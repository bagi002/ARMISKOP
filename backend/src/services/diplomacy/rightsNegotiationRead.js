import { describeRightsDemand, describeRightsOutcome, describeRightsWait } from '../../../../shared/confederation/index.js';
import { findLatestRightsDemand } from '../../repositories/confederation/rightsAnswerRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { isAiControlledState } from '../multiplayer/aiStateControl.js';
import { canViewStatePrivate } from './statePrivateAccess.js';

// player === undefined je GM partija bez sjedista; pregovor inace vide vlasnik i GM (REQ-SW-664).
async function loadRightsNegotiation(simulationId, confederationId, memberId, player) {
  if (!(await canViewStatePrivate(simulationId, memberId, player))) return null;
  const demand = await findLatestRightsDemand(simulationId, confederationId, memberId);
  if (!demand) return null;
  const { status, createdTurn, expiresTurn, resolvedTurn, note, payload } = demand;
  const pending = status === 'pending';
  return {
    status,
    ...describeRightsOutcome(status),
    createdTurn,
    resolvedTurn,
    requested: describeRightsDemand(payload),
    detail: pending
      ? describeRightsWait({
        answeredByAi: await isAiControlledState(simulationId, confederationId),
        turnNumber: await findSimulationTurnNumber(simulationId),
        expiresTurn
      })
      : note
  };
}

export { loadRightsNegotiation };
