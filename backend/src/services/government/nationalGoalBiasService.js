import { isGoalCompleted, resolveGoalBias } from '../../../../shared/government/nationalGoalPolicy.js';
import { all } from '../../config/database.js';
import {
  listActiveStateGoals,
  listStateGoals,
  markGoalCompleted
} from '../../repositories/government/nationalGoalRepository.js';

// Ucitavanje bias-a i oznacavanje ispunjenih ciljeva (REQ-SW-686).

async function loadGoalWorld(simulationId, stateId) {
  const [membership] = await all(
    `SELECT confederation_state_id FROM simulation_confederation_members
     WHERE simulation_id = ? AND member_state_id = ?;`,
    [simulationId, stateId]
  );
  const [state] = await all(
    `SELECT absorbed_into_state_id FROM simulation_states WHERE id = ? AND simulation_id = ?;`,
    [stateId, simulationId]
  );
  const heldRows = await all(
    `SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ?;`,
    [simulationId, stateId]
  );
  const allyRows = await all(
    `SELECT CASE WHEN state_a_id = ? THEN state_b_id ELSE state_a_id END AS ally_id
     FROM simulation_treaties
     WHERE simulation_id = ? AND kind = 'alliance' AND status = 'active'
       AND (state_a_id = ? OR state_b_id = ?);`,
    [stateId, simulationId, stateId, stateId]
  );
  const absorbedTargets = await all(
    `SELECT id FROM simulation_states
     WHERE simulation_id = ? AND absorbed_into_state_id = ?;`,
    [simulationId, stateId]
  );
  const nameRows = await all(
    `SELECT name FROM simulation_states
     WHERE simulation_id = ? AND COALESCE(absorbed_into_state_id, 0) = 0;`,
    [simulationId]
  );
  return {
    confederationId: membership ? Number(membership.confederation_state_id) : null,
    absorbedIntoStateId: state?.absorbed_into_state_id ? Number(state.absorbed_into_state_id) : null,
    heldCityIds: new Set(heldRows.map((row) => Number(row.id))),
    alliedStateIds: new Set(allyRows.map((row) => Number(row.ally_id))),
    absorbedTargetIds: new Set(absorbedTargets.map((row) => Number(row.id))),
    stateNameKeys: new Set(nameRows.map((row) => String(row.name).toLocaleLowerCase('sr')))
  };
}

async function refreshCompletedGoals(simulationId, stateId) {
  const goals = await listActiveStateGoals(stateId);
  if (!goals.length) return [];
  const world = await loadGoalWorld(simulationId, stateId);
  const remaining = [];
  for (const goal of goals) {
    const targetAbsorbedIntoSelf = goal.kind === 'unify_with'
      && world.absorbedTargetIds.has(Number(goal.params?.targetStateId));
    if (isGoalCompleted(goal, { ...world, targetAbsorbedIntoSelf })) {
      await markGoalCompleted(goal.id);
      continue;
    }
    remaining.push(goal);
  }
  return remaining;
}

async function loadStateGoalBias(simulationId, stateId) {
  const goals = await refreshCompletedGoals(simulationId, stateId);
  return resolveGoalBias(goals);
}

async function presentStateGoalsForViewer(stateId, { canView } = {}) {
  if (!canView) return null;
  return listStateGoals(stateId);
}

export {
  loadStateGoalBias,
  presentStateGoalsForViewer,
  refreshCompletedGoals
};
