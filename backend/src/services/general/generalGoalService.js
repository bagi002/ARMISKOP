import { all } from '../../config/database.js';
import { normalizeGoalParams } from '../../../../shared/military/index.js';
import {
  deleteArmyGoal, findArmyGoal, insertArmyGoal, markArmyGoalsByGm, moveArmyGoal, updateArmyGoalParams
} from '../../repositories/general/generalGoalRepository.js';
import { loadMovementMap } from '../../repositories/movement/unitPositionRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationArmyReserveRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { getGeneralRecord, loadGeneralArmyContext } from './generalReadService.js';

function assertGoalsEditable(context) {
  if (context.isUnArmy) {
    throw conflictError('Ciljeve UN vojske odredjuje mandat rezolucije.', 'un_goals_mandate_only');
  }
}

// Izmjene ciljeva generala (REQ-SW-390, REQ-SW-400).
async function countStateCells(simulationId, stateId) {
  const context = await loadMovementMap(simulationId);
  if (!context) return 0;
  let count = 0;
  context.holderByCell.forEach((holder) => {
    if (Number(holder) === Number(stateId)) count += 1;
  });
  return count;
}

async function ensureStatesExist(simulationId, stateIds) {
  for (const stateId of stateIds.filter(Boolean)) {
    const [row] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
    if (!row) throw validationError('Izabrana drzava ne postoji u simulaciji.', 'goal_state_not_found');
  }
}

async function ensureCitiesExist(simulationId, cityIds) {
  for (const cityId of cityIds.filter(Boolean)) {
    const [row] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND id = ?;', [simulationId, cityId]);
    if (!row) throw validationError('Izabrani grad ne postoji u simulaciji.', 'goal_city_not_found');
  }
}

// previous: postojeci cilj (pri izmjeni); broj celija mete se pamti pri zadavanju ili promjeni mete.
async function resolveGoalParams(simulationId, kind, rawParams, previous = null) {
  const normalized = normalizeGoalParams(kind, rawParams);
  if (normalized.error) throw validationError(normalized.error, 'invalid_goal');
  const params = normalized.params;
  await ensureStatesExist(simulationId, [params.targetStateId, params.allyStateId]);
  await ensureCitiesExist(simulationId, [params.cityId, ...(params.cityIds ?? [])]);
  if (kind === 'attack_state') {
    const sameTarget = previous && Number(previous.params.targetStateId) === Number(params.targetStateId);
    params.baselineCells = sameTarget ? Number(previous.params.baselineCells) || 0 : await countStateCells(simulationId, params.targetStateId);
  }
  return params;
}

async function addGeneralGoal(simulationIdValue, armyIdValue, payload) {
  const context = await loadGeneralArmyContext(simulationIdValue, armyIdValue);
  assertGoalsEditable(context);
  const kind = String(payload?.kind ?? '');
  const params = await resolveGoalParams(context.simulationId, kind, payload?.params);
  const turnNumber = await findSimulationTurnNumber(context.simulationId);
  await withTransaction(async () => {
    await markArmyGoalsByGm(context.armyId);
    await insertArmyGoal({ ...context, kind, params, turnNumber });
  });
  return getGeneralRecord(context.simulationId, context.armyId);
}

async function loadGoalOrThrow(armyId, goalIdValue) {
  const goal = await findArmyGoal(armyId, parsePositiveInteger(goalIdValue, 'ID cilja'));
  if (!goal) throw notFoundError('Cilj nije pronadjen.', 'goal_not_found');
  return goal;
}

async function updateGeneralGoal(simulationIdValue, armyIdValue, goalIdValue, payload) {
  const context = await loadGeneralArmyContext(simulationIdValue, armyIdValue);
  assertGoalsEditable(context);
  const goal = await loadGoalOrThrow(context.armyId, goalIdValue);
  const params = await resolveGoalParams(context.simulationId, goal.kind, payload?.params, goal);
  await withTransaction(async () => {
    await updateArmyGoalParams(goal.id, params);
    await markArmyGoalsByGm(context.armyId);
  });
  return getGeneralRecord(context.simulationId, context.armyId);
}

async function moveGeneralGoal(simulationIdValue, armyIdValue, goalIdValue, payload) {
  const context = await loadGeneralArmyContext(simulationIdValue, armyIdValue);
  assertGoalsEditable(context);
  const goal = await loadGoalOrThrow(context.armyId, goalIdValue);
  const direction = payload?.direction;
  if (direction !== 'up' && direction !== 'down') throw validationError('Smjer mora biti "up" ili "down".', 'invalid_direction');
  await withTransaction(async () => {
    await moveArmyGoal(context.armyId, goal.id, direction);
    await markArmyGoalsByGm(context.armyId);
  });
  return getGeneralRecord(context.simulationId, context.armyId);
}

async function deleteGeneralGoal(simulationIdValue, armyIdValue, goalIdValue) {
  const context = await loadGeneralArmyContext(simulationIdValue, armyIdValue);
  assertGoalsEditable(context);
  const goal = await loadGoalOrThrow(context.armyId, goalIdValue);
  await withTransaction(async () => {
    await deleteArmyGoal(context.armyId, goal.id);
    await markArmyGoalsByGm(context.armyId);
  });
  return getGeneralRecord(context.simulationId, context.armyId);
}

export { addGeneralGoal, deleteGeneralGoal, moveGeneralGoal, resolveGoalParams, updateGeneralGoal };
