import { all } from '../../config/database.js';
import {
  OFFER_KIND_LABELS,
  RELATION_DELTAS,
  REPUTATION_DELTAS,
  TREATY_KINDS,
  describeTreatyTerms,
  resolveTreatyEndTurn
} from '../../../../shared/diplomacy/index.js';
import { conflictError } from '../../services/warErrors.js';
import { ensureNoNonAggressionConflict } from '../simulationPeaceObligationRepository.js';
import { ensureNoUnWarEntryBan } from '../simulationUnMeasureEnforcementRepository.js';
import { insertWarParticipant } from '../simulationWarParticipantRepository.js';
import { listWarParticipantRows } from '../simulationWarSharedRepository.js';
import { bumpWarVersion, loadActiveWarContext } from '../simulationWarWriteHelpers.js';
import { recordWarJoined } from './diplomacyWarHooks.js';
import { applyDiplomacyEvent } from './relationRepository.js';
import { insertTreaty } from './treatyRepository.js';
import { executeUltimatum } from './ultimatumExecutionRepository.js';

// Ishodi ponuda (REQ-SW-364, REQ-SW-367, REQ-SW-368); koriste ih radnje GM-a i korak poteza.
function resolveGrantee(offer) {
  const direction = offer.terms.direction ?? 'mutual';
  if (offer.kind !== 'passage' || direction === 'mutual') return null;
  return direction === 'to_sender' ? offer.fromStateId : offer.toStateId;
}

async function acceptTreatyOffer(simulationId, offer, turn) {
  const treatyId = await insertTreaty(simulationId, {
    kind: offer.kind, stateAId: offer.fromStateId, stateBId: offer.toStateId, granteeStateId: resolveGrantee(offer),
    terms: offer.terms, offerId: offer.id, startTurn: turn, endTurn: resolveTreatyEndTurn(offer.kind, turn, offer.terms)
  });
  const terms = describeTreatyTerms(offer.kind, offer.terms);
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: offer.fromStateId, stateBId: offer.toStateId, kind: 'treaty_signed',
    note: `${TREATY_KINDS[offer.kind].label}${terms ? ` (${terms})` : ''}`, refKey: `treaty_signed:${treatyId}`
  });
  return treatyId;
}

async function acceptUltimatum(simulationId, offer, turn) {
  const executed = await executeUltimatum(simulationId, offer, turn);
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: offer.toStateId, stateBId: offer.fromStateId, kind: 'ultimatum_accepted',
    relationDelta: RELATION_DELTAS.ultimatumAccepted, note: `Prihvaćen ultimatum: ${executed}`, refKey: `ultimatum:${offer.id}`
  });
  return executed;
}

// Odbijen ili istekao ultimatum: -25 i posiljalac dobija povod za rat (paket F cita ovaj dogadjaj).
async function rejectUltimatum(simulationId, offer, turn, expired = false) {
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: offer.toStateId, stateBId: offer.fromStateId, kind: 'ultimatum_rejected',
    relationDelta: RELATION_DELTAS.ultimatumRejected, note: expired ? 'Ultimatum istekao bez odgovora' : 'Ultimatum odbijen',
    refKey: `ultimatum:${offer.id}`
  });
}

async function refuseAllianceCall(simulationId, offer, turn, expired = false) {
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: offer.toStateId, stateBId: offer.fromStateId, kind: 'alliance_refused',
    relationDelta: RELATION_DELTAS.allianceRefused, reputationDelta: REPUTATION_DELTAS.allianceRefused,
    note: expired ? 'Poziv saveznika u rat ostao bez odgovora' : 'Odbijen poziv saveznika u rat', refKey: `alliance_answer:${offer.id}`
  });
}

async function acceptAllianceCall(simulationId, offer, turn) {
  const { simulation } = await loadActiveWarContext(simulationId, offer.warId);
  const side = offer.terms.side === 'A' ? 'A' : 'B';
  const participants = (await listWarParticipantRows(offer.warId)).filter((row) => row.status === 'active');
  if (participants.some((row) => Number(row.state_id) === offer.toStateId)) {
    throw conflictError('Država već učestvuje u ovom ratu.', 'participant_already_active');
  }
  const opposingIds = participants.filter((row) => row.side !== side && row.state_id !== null).map((row) => Number(row.state_id));
  await ensureNoNonAggressionConflict(simulationId, [offer.toStateId], opposingIds, 'Ulazak u rat protiv ove strane');
  await ensureNoUnWarEntryBan(simulationId, offer.warId, [offer.toStateId]);
  const [stateRow] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE id = ?;', [offer.toStateId]);
  await insertWarParticipant({ simulationId, warId: offer.warId, stateRow, side, simulation, answeredOfferId: offer.id });
  await recordWarJoined(simulationId, offer.warId, [offer.toStateId], opposingIds, side);
  await bumpWarVersion(offer.warId);
  await applyDiplomacyEvent(simulationId, {
    turn, stateAId: offer.toStateId, stateBId: offer.fromStateId, kind: 'alliance_joined',
    note: 'Saveznik ušao u rat', refKey: `alliance_answer:${offer.id}`
  });
}

function offerLabel(offer) {
  return OFFER_KIND_LABELS[offer.kind] ?? offer.kind;
}

export { acceptAllianceCall, acceptTreatyOffer, acceptUltimatum, offerLabel, refuseAllianceCall, rejectUltimatum };
