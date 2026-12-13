import { run } from '../config/database.js';
import { resolveWarCompletionAfterExits } from '../combat/warLifecyclePolicy.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { completeWar } from './simulationBattleSettlementRepository.js';
import { applyPeaceClauses } from './simulationWarPeaceClauseRepository.js';
import { finalizeMapWarChanges } from './simulationMapMutationRepository.js';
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
import { recordPeaceSigned } from './diplomacy/diplomacyWarHooks.js';

function resolveExitingParticipants(payload, activeParticipantRows) {
  if (payload.scope === 'comprehensive') {
    return activeParticipantRows.map((participant) => Number(participant.id));
  }

  const activeIds = new Set(activeParticipantRows.map((participant) => Number(participant.id)));

  for (const participantId of payload.exitingParticipantIds) {
    if (!activeIds.has(participantId)) {
      throw conflictError('Izabrani ucesnik vise nije aktivan u ovom ratu.', 'participant_not_active');
    }
  }

  return payload.exitingParticipantIds;
}

function ensureSignatoriesCoverBothSides(signatoryParticipantIds, participantRowById) {
  const representedSides = new Set();

  for (const signatoryId of signatoryParticipantIds) {
    const participant = participantRowById.get(signatoryId);

    if (!participant || participant.status !== 'active') {
      throw conflictError('Potpisnik sporazuma vise nije aktivan ucesnik ovog rata.', 'signatory_not_active');
    }

    representedSides.add(participant.side);
  }

  if (!representedSides.has('A') || !representedSides.has('B')) {
    throw validationError('Sporazum mora imati najmanje jednog potpisnika sa obe strane rata.', 'signatories_missing_side');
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
async function insertPeaceAgreementRecord(simulationId, warId, payload) {
  const { simulation, warRow } = await loadActiveWarContext(simulationId, warId, payload.expectedVersion);
  const participantRows = await listWarParticipantRows(warId);
  const activeParticipantRows = participantRows.filter((participant) => participant.status === 'active');
  const participantRowById = new Map(participantRows.map((participant) => [Number(participant.id), participant]));
  const exitingParticipantIds = resolveExitingParticipants(payload, activeParticipantRows);

  if (payload.scope !== 'ceasefire' && exitingParticipantIds.length === 0) {
    throw validationError('Sporazum mora imati najmanje jednog ucesnika koji izlazi iz rata.', 'peace_without_exits');
  }

  ensureSignatoriesCoverBothSides(payload.signatoryParticipantIds, participantRowById);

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
  await finalizeMapWarChanges(simulationId);

  if (!endsWar) await run('UPDATE simulation_wars SET version = version + 1 WHERE id = ?;', [warId]);

  return { agreementId, warId: Number(warRow.id), endedWar: endsWar };
}

async function createPeaceAgreement(simulationId, warId, payload) {
  return withTransaction(() => insertPeaceAgreementRecord(simulationId, warId, payload));
}

export { createPeaceAgreement, insertPeaceAgreementRecord };
