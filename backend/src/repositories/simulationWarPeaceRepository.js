import { SECESSION_OUTCOMES, outcomeForWinner } from '../../../shared/confederation/index.js';
import { findCrisisByWarId } from './confederation/independenceCrisisRepository.js';
import { run } from '../config/database.js';
import { resolveWarCompletionAfterExits } from '../combat/warLifecyclePolicy.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { completeWar, settleWarBattles } from './simulationBattleSettlementRepository.js';
import { applyPeaceClauses } from './simulationWarPeaceClauseRepository.js';
import { finalizeMapWarChanges } from './simulationMapFinalizeRepository.js';
import { listWarParticipantRows } from './simulationWarSharedRepository.js';
import {
  insertPeaceAgreement,
  insertPeaceParties,
  markParticipantsExited,
  releaseParticipantEngagements,
  settleBattlesAffectedByExits
} from './simulationWarPeaceWriteHelpers.js';
import { loadActiveWarContext, withTransaction } from './simulationWarWriteHelpers.js';
import { settleOccupationZones } from './simulationWarPeaceZoneRepository.js';
import { closeStaleAllianceCalls } from './diplomacy/treatyOfferRepository.js';
import { loadSecessionSettlement, resolveSecessionSettlement } from './confederation/secessionSettlementRepository.js';
import { recordPeaceSigned } from './diplomacy/diplomacyWarHooks.js';

function resolveExitingParticipants(payload, activeParticipantRows) {
  if (payload.scope === 'comprehensive') {
    return activeParticipantRows.map((participant) => Number(participant.id));
  }

  const activeIds = new Set(activeParticipantRows.map((participant) => Number(participant.id)));

  for (const participantId of payload.exitingParticipantIds) {
    if (!activeIds.has(participantId)) {
      throw conflictError('Izabrani učesnik više nije aktivan u ovom ratu.', 'participant_not_active');
    }
  }

  return payload.exitingParticipantIds;
}

function ensureSignatoriesCoverBothSides(signatoryParticipantIds, participantRowById) {
  const representedSides = new Set();

  for (const signatoryId of signatoryParticipantIds) {
    const participant = participantRowById.get(signatoryId);

    if (!participant || participant.status !== 'active') {
      throw conflictError('Potpisnik sporazuma više nije aktivan učesnik ovog rata.', 'signatory_not_active');
    }

    representedSides.add(participant.side);
  }

  if (!representedSides.has('A') || !representedSides.has('B')) {
    throw validationError('Sporazum mora imati najmanje jednog potpisnika sa obje strane rata.', 'signatories_missing_side');
  }
}

function resolveWarEnding(payload, activeParticipantRows, exitingParticipantIds) {
  if (payload.scope === 'ceasefire') {
    return false;
  }

  const remainingActive = activeParticipantRows.filter(
    (participant) => !exitingParticipantIds.includes(Number(participant.id))
  );
  const warCompletionReason = resolveWarCompletionAfterExits({
    activeSideACount: remainingActive.filter((participant) => participant.side === 'A').length,
    activeSideBCount: remainingActive.filter((participant) => participant.side === 'B').length
  });

  return payload.scope === 'comprehensive' || warCompletionReason !== null;
}

// Bez sopstvene transakcije (npr. izvrsilac odluke premijera, REQ-SW-421).
async function insertPeaceAgreementRecord(simulationId, warId, payload, turnClock = null) {
  const context = await loadActiveWarContext(simulationId, warId, payload.expectedVersion);
  const { warRow } = context;
  const simulation = turnClock ?? context.simulation;
  const participantRows = await listWarParticipantRows(warId);
  const activeParticipantRows = participantRows.filter((participant) => participant.status === 'active');
  const participantRowById = new Map(participantRows.map((participant) => [Number(participant.id), participant]));
  const exitingParticipantIds = resolveExitingParticipants(payload, activeParticipantRows);

  if (payload.scope !== 'ceasefire' && exitingParticipantIds.length === 0) {
    throw validationError('Sporazum mora imati najmanje jednog učesnika koji izlazi iz rata.', 'peace_without_exits');
  }

  ensureSignatoriesCoverBothSides(payload.signatoryParticipantIds, participantRowById);

  const crisis = await loadSecessionSettlement(simulationId, warId, payload, participantRows);
  if (crisis && payload.secessionOutcome) await settleWarBattles(warId, { completionReason: 'peace_agreement', simulation });

  const endsWar = resolveWarEnding(payload, activeParticipantRows, exitingParticipantIds);
  const agreementId = await insertPeaceAgreement(simulationId, warId, payload, simulation, endsWar);

  await insertPeaceParties(simulationId, agreementId, participantRowById, [
    ...payload.signatoryParticipantIds.map((participantId) => ({ participantId, role: 'signatory' })),
    ...exitingParticipantIds.map((participantId) => ({ participantId, role: 'exit' }))
  ]);
  if (payload.scope !== 'ceasefire') {
    await releaseParticipantEngagements(warId, exitingParticipantIds, simulation.turnNumber);
    await markParticipantsExited(exitingParticipantIds, agreementId, simulation, 'peace_agreement');
    await settleBattlesAffectedByExits(warId, exitingParticipantIds, simulation);
    await closeStaleAllianceCalls(warId, simulation.turnNumber);
    await recordPeaceSigned(simulationId, agreementId, exitingParticipantIds.map((id) => participantRowById.get(id)), activeParticipantRows);
  }

  if (endsWar) {
    await completeWar(warId, { completionReason: 'peace', simulation, exitReason: 'war_completed', finalizeMap: false });
  }

  const clauseContext = {
    simulationId,
    warId,
    agreementId,
    simulation,
    participantRows,
    participantRowById,
    signatoryIds: new Set(payload.signatoryParticipantIds)
  };
  await settleOccupationZones(clauseContext, {
    principle: payload.territorialPrinciple,
    decisions: payload.occupationDecisions
  });
  await applyPeaceClauses(clauseContext, payload.clauses);
  if (crisis && payload.secessionOutcome) await resolveSecessionSettlement(crisis, payload.secessionOutcome);
  await finalizeMapWarChanges(simulationId);

  if (!endsWar) await run('UPDATE simulation_wars SET version = version + 1 WHERE id = ?;', [warId]);

  return { agreementId, warId: Number(warRow.id), endedWar: endsWar };
}

async function createPeaceAgreement(simulationId, warId, payload) {
  return withTransaction(() => insertPeaceAgreementRecord(simulationId, warId, payload));
}

// U obracunu bitke i poteza: nedvosmislen poraz primjenjuje iste posljedice kao potpisani mir.
async function settleSecessionDefeat(simulationId, warId, victoriousSide, simulation) {
  const crisis = await findCrisisByWarId(simulationId, warId);
  if (!crisis) return null;
  if (!victoriousSide) return { endedWar: false };
  const principals = (await listWarParticipantRows(warId))
    .filter((row) => row.status === 'active' && [crisis.confederationStateId, crisis.republicStateId].includes(Number(row.state_id)));
  const winner = principals.find((row) => row.side === victoriousSide);
  if (principals.length !== 2 || !winner) return { endedWar: false };

  const secessionOutcome = outcomeForWinner(crisis, winner.state_id);
  return insertPeaceAgreementRecord(simulationId, warId, {
    name: SECESSION_OUTCOMES[secessionOutcome],
    description: 'Ishod nakon poraza jedne strane u ratu za nezavisnost.',
    scope: 'comprehensive', signatoryParticipantIds: principals.map((row) => Number(row.id)),
    exitingParticipantIds: [], ceasefireDurationMonths: null, territorialPrinciple: 'status_quo_ante',
    occupationDecisions: [], clauses: [], secessionOutcome
  }, simulation);
}

export { createPeaceAgreement, insertPeaceAgreementRecord, settleSecessionDefeat };
