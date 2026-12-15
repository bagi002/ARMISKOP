import { all } from '../../config/database.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError } from '../warErrors.js';

const UPRISING_APPROVAL_KIND = 'exile_uprising_approval';

async function findMovementSponsorId(simulationId, stateId) {
  const [movement] = await all(
    'SELECT sponsor_state_id FROM simulation_kin_movements WHERE simulation_id = ? AND movement_state_id = ?;',
    [simulationId, stateId]
  );
  return movement ? Number(movement.sponsor_state_id) : null;
}

async function isSponsoredExile(simulationId, stateId) {
  return (await findMovementSponsorId(simulationId, stateId)) !== null;
}

async function findUprisingPatron(simulationId, stateId, map, targetId) {
  const sponsorStateId = await findMovementSponsorId(simulationId, stateId);
  if (sponsorStateId === null) return null;
  const holders = new Set((map?.holders ?? []).map(Number));
  const candidates = await all(
    `SELECT patron.id, patron.name, patron.is_confederation
     FROM simulation_states patron
     WHERE patron.simulation_id = ? AND patron.id = ? AND patron.id <> ? AND patron.id <> ?
       AND patron.absorbed_into_state_id IS NULL AND patron.is_un_entity = 0;`,
    [simulationId, sponsorStateId, stateId, targetId ?? -1]
  );
  const patron = candidates.find((candidate) => holders.has(Number(candidate.id)) || candidate.is_confederation);
  return patron ? { stateId: Number(patron.id), name: patron.name } : null;
}

async function findPendingUprisingApproval(simulationId, movementStateId, patronStateId, targetStateId) {
  const requests = await listOpenDecisionsByKind(simulationId, UPRISING_APPROVAL_KIND);
  return requests.find((request) => request.stateId === patronStateId
    && request.payload.movementStateId === movementStateId
    && request.payload.targetStateId === targetStateId) ?? null;
}

async function requestUprisingApproval(simulationId, context, target, turnNumber) {
  const patron = await findUprisingPatron(simulationId, context.state.id, context.map, target.stateId);
  if (!patron) throw conflictError('Vlada u egzilu nema matičnu državu koja može odobriti ustanak.', 'uprising_patron_missing');
  const pending = await findPendingUprisingApproval(simulationId, context.state.id, patron.stateId, target.stateId);
  const decisionId = pending?.id ?? await createPendingDecision({
    simulationId,
    stateId: patron.stateId,
    post: 'foreign',
    optionKey: 'foreign.consent',
    kind: UPRISING_APPROVAL_KIND,
    payload: { movementStateId: context.state.id, movementName: context.state.name, targetStateId: target.stateId },
    summary: `${context.state.name} traži odobrenje ustanka u državi ${target.name}.`,
    visibleTurn: turnNumber
  });
  return { pending: true, decisionId, patron };
}

export { UPRISING_APPROVAL_KIND, findPendingUprisingApproval, findUprisingPatron, isSponsoredExile, requestUprisingApproval };
