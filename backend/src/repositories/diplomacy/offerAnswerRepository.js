import { all } from '../../config/database.js';
import {
  OFFER_ANSWER_KIND, OFFER_ANSWER_STATUSES, OFFER_KIND_LABELS, describeOfferOutcome
} from '../../../../shared/diplomacy/index.js';
import { resolvePendingExpiry } from '../../../../shared/government/index.js';
import { insertPendingDecision } from '../government/pendingDecisionRepository.js';
import { findTurnNumber } from './relationRepository.js';

// Depesa drzavi igraca za svaku njenu ponudu zatvorenu u ovom ili proslom potezu (REQ-SW-681).
// Odgovor AI drzave (posle upisa poteza), istek roka i odgovor igraca/GM-a hvataju se istim upitom;
// ponovni poziv ne pravi duplikat (NOT EXISTS po offerId).
const PLAIN_NOTES = new Set(['Prihvaćena', 'Odbijena', 'Ponuda istekla']);

async function listUnansweredOffers(simulationId, turnNumber) {
  return all(
    `SELECT o.id, o.kind, o.status, o.result_note, o.resolved_turn, o.from_state_id, o.to_state_id, target.name AS to_name
       FROM simulation_treaty_offers o
       JOIN simulation_states sender ON sender.id = o.from_state_id
       JOIN simulation_states target ON target.id = o.to_state_id
      WHERE o.simulation_id = ? AND o.status IN (${OFFER_ANSWER_STATUSES.map(() => '?').join(', ')})
        AND o.resolved_turn >= ?
        AND sender.player_id IS NOT NULL AND sender.absorbed_into_state_id IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM simulation_pending_decisions answer
           WHERE answer.simulation_id = o.simulation_id AND answer.kind = ?
             AND json_extract(answer.payload_json, '$.offerId') = o.id);`,
    [simulationId, ...OFFER_ANSWER_STATUSES, turnNumber - 1, OFFER_ANSWER_KIND]
  );
}

async function insertOfferAnswers(simulationId, turnNumber) {
  const rows = await listUnansweredOffers(simulationId, turnNumber);
  for (const row of rows) {
    const offerLabel = OFFER_KIND_LABELS[row.kind] ?? row.kind;
    const outcome = describeOfferOutcome(row.status).label.toLowerCase();
    await insertPendingDecision({
      simulationId,
      stateId: Number(row.from_state_id),
      post: 'foreign',
      optionKey: 'foreign.treaties',
      kind: OFFER_ANSWER_KIND,
      payload: {
        offerId: Number(row.id),
        offerKind: row.kind,
        offerLabel,
        toStateId: Number(row.to_state_id),
        toName: row.to_name,
        outcome: row.status,
        resolvedTurn: Number(row.resolved_turn),
        note: PLAIN_NOTES.has(row.result_note) ? null : row.result_note
      },
      summary: `${row.to_name}: ${offerLabel.toLowerCase()} - ${outcome}.`,
      createdTurn: turnNumber,
      expiresTurn: resolvePendingExpiry(turnNumber)
    });
  }
  return rows.length;
}

// Faza posle AI drzava i rokova ponuda: depese za tekuci potez.
async function insertCurrentOfferAnswers(simulationId) {
  return insertOfferAnswers(simulationId, await findTurnNumber(simulationId));
}

export { insertCurrentOfferAnswers, insertOfferAnswers };
