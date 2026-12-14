import { UPRISING_MEDIATION_INTERVAL_TURNS, isUprisingMediationDue } from '../../../../shared/confederation/uprisingSettlementPolicy.js';
import { all } from '../../config/database.js';
import {
  listConfederationUprisings, uprisingSurvivalBlock, UPRISING_SURVIVAL_MONTHS
} from '../../repositories/confederation/uprisingConfederationRepository.js';
import { findNegotiation, insertNegotiation, listWarNegotiations } from '../../repositories/peace/peaceNegotiationRepository.js';
import { listWarParticipantRows } from '../../repositories/simulationWarSharedRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { conflictError } from '../warErrors.js';
import { addRound } from './peaceNegotiationService.js';
import { assessUprisingStanding, buildSettlementTerms } from './uprisingSettlementService.js';

// Posredovanje konfederacije u ustanku (REQ-SW-769, REQ-SW-795, REQ-SW-796): AI konfederacija ponavlja ponudu
// na svakih UPRISING_MEDIATION_INTERVAL_TURNS poteza; predug rat sa legitimnim ustankom rjesava prijemom ustanika.

function mediationBlock(uprising) {
  if (uprising.federationParticipated) return 'Konfederacija je učestvovala u ovom ratu.';
  if (!uprising.stillOpposed) return 'Ustanici i napadnuta republika više nisu na suprotnim stranama.';
  return uprisingSurvivalBlock(uprising);
}

// Potez posljednje ponude konfederacije u ovom ratu ili null.
function lastOfferTurn(negotiations, confederationId) {
  const turns = negotiations.filter((entry) => entry.rounds[0]?.senderStateId === confederationId).map((entry) => entry.openedTurn);
  return turns.length ? Math.max(...turns) : null;
}

async function getUprisingMediationStatus(simulationId, warId) {
  const [uprising] = await listConfederationUprisings(simulationId, { warId, activeOnly: true });
  if (!uprising) return null;
  const negotiations = await listWarNegotiations(simulationId, warId);
  const standing = await assessUprisingStanding(uprising);
  const last = lastOfferTurn(negotiations, uprising.confederationId);
  return {
    legitimate: standing.legitimate,
    legitimacyReason: standing.reason,
    settlementDue: standing.settlementDue,
    nextOfferTurn: last === null ? null : last + UPRISING_MEDIATION_INTERVAL_TURNS,
    confederationId: uprising.confederationId,
    confederationName: uprising.confederationName,
    elapsedMonths: uprising.elapsedMonths,
    minimumMonths: UPRISING_SURVIVAL_MONTHS,
    heldCityCount: uprising.heldCityCount,
    block: mediationBlock(uprising) ?? (negotiations.some((entry) => entry.status === 'open') ? 'Pregovori su već u toku.' : null)
  };
}

async function openUprisingMediation(simulationId, warId, playerId = null) {
  return withTransaction(async () => {
    const [uprising] = await listConfederationUprisings(simulationId, { warId, activeOnly: true });
    if (!uprising) throw conflictError('Rat nema aktivan ustanak protiv članice.', 'uprising_mediation_unavailable');
    const { confederationId, confederationName, confederationPlayerId } = uprising;
    const allowed = playerId === null
      ? (await listAiControlledStateIds(simulationId)).has(confederationId)
      : confederationPlayerId === playerId;
    if (!allowed) throw Object.assign(new Error('Posredovanje pokreće konfederacija napadnute republike.'), { statusCode: 403 });
    const negotiations = await listWarNegotiations(simulationId, warId);
    const [calendar] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
    const turnNumber = Number(calendar.turn_number);
    if (playerId === null && !isUprisingMediationDue({ lastOfferTurn: lastOfferTurn(negotiations, confederationId), turnNumber })) return null;
    const block = mediationBlock(uprising);
    if (block || negotiations.some((entry) => entry.status === 'open')) {
      if (playerId === null) return null;
      throw conflictError(block ?? 'Pregovori su već u toku.', 'uprising_mediation_unavailable');
    }

    const participants = (await listWarParticipantRows(warId)).filter(({ status }) => status === 'active');
    const rebel = participants.find(({ state_id: id }) => Number(id) === uprising.rebelId);
    const target = participants.find(({ state_id: id }) => Number(id) === uprising.targetId);
    if (!rebel || !target || rebel.side === target.side) {
      throw conflictError('Ustanici i napadnuta republika ne učestvuju na suprotnim stranama ovog rata.', 'uprising_mediation_unavailable');
    }

    const { settlementDue } = await assessUprisingStanding(uprising);
    const negotiationId = await insertNegotiation(simulationId, warId, turnNumber);
    const body = {
      name: `${settlementDue ? 'Rješenje rata' : 'Mirovni predlog'} — ${confederationName}`.slice(0, 120),
      description: settlementDue
        ? `Rat traje predugo. ${confederationName} predlaže mir uz teritoriju koju učesnici trenutno drže i prijem ustanika u konfederaciju.`
        : `${confederationName} predlaže mir uz teritoriju koju učesnici trenutno drže.`,
      scope: 'comprehensive',
      signatoryParticipantIds: participants.map(({ id }) => Number(id)),
      exitingParticipantIds: [],
      territorialPrinciple: 'uti_possidetis',
      occupationDecisions: [],
      clauses: [],
      ...(settlementDue ? { uprisingSettlement: buildSettlementTerms(uprising) } : {})
    };
    const sender = { stateId: confederationId, playerId };
    const parties = await addRound(simulationId, negotiationId, { roundNumber: 1, warId, body, sender, mediator: true });
    if (!parties.requiredPlayerIds.length && !parties.requiredAiStateIds.length) {
      throw conflictError('Nema učesnika koji mogu odgovoriti na ponudu.', 'uprising_mediation_unavailable');
    }
    return findNegotiation(simulationId, negotiationId);
  });
}

async function applyUprisingMediationTurn(simulationId) {
  const uprisings = await listConfederationUprisings(simulationId, { activeOnly: true });
  if (!uprisings.length) return;
  const ai = await listAiControlledStateIds(simulationId);
  for (const uprising of uprisings) {
    if (!ai.has(uprising.confederationId) || mediationBlock(uprising)) continue;
    await openUprisingMediation(simulationId, uprising.warId);
  }
}

export { applyUprisingMediationTurn, getUprisingMediationStatus, openUprisingMediation };
