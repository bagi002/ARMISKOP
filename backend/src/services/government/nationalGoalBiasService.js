import { isGoalCompleted, lean, resolveGoalBias } from '../../../../shared/government/nationalGoalPolicy.js';
import { all } from '../../config/database.js';
import {
  listActiveStateGoals,
  listStateGoals,
  markGoalCompleted
} from '../../repositories/government/nationalGoalRepository.js';
import { listKinMovements } from '../../repositories/nationality/kinMovementRepository.js';
import { applyUprisingPriorities, loadUprisingLosses, withReclaimGoal } from './uprisingGoalService.js';
import { applyRevanchePriorities, loadRevancheClaims, withRevancheGoals } from './revancheGoalService.js';
import { loadReclaimArmament, withArmamentGoal } from './reclaimArmamentService.js';
import { applyDisputePriorities, loadStateDisputes, withDisputeGoals } from './territorialDisputeService.js';
import { loadNationGrowth, withNationGoal } from '../nationality/nationGrowthService.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';

// Ucitavanje bias-a i oznacavanje ispunjenih ciljeva (REQ-SW-686 / REQ-SW-705).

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
  // form_state je ispunjen tek kada drzava tog imena drzi teritoriju; vlada u egzilu jos nije formirana drzava.
  const { exileStateIds } = await loadExileJurisdictions(simulationId);
  const nameRows = (await all(
    `SELECT id, name FROM simulation_states
     WHERE simulation_id = ? AND COALESCE(absorbed_into_state_id, 0) = 0;`,
    [simulationId]
  )).filter((row) => !exileStateIds.has(Number(row.id)));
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

// Pretenzija se odnosi samo na gradove koje drzava trenutno ne drzi (REQ-SW-711).
async function dropHeldClaims(simulationId, stateId, bias) {
  if (!bias.captureCityIds.size) return;
  const held = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  held.forEach((row) => bias.captureCityIds.delete(Number(row.id)));
}

async function loadStateGoalBias(simulationId, stateId) {
  const goals = await refreshCompletedGoals(simulationId, stateId);
  // Teritorija izgubljena u ustanku je prvi cilj dok je drzava ne vrati (REQ-SW-770).
  const { lost } = await loadUprisingLosses(simulationId, stateId);
  // Revansizam poslije mira u ratu iz ustanka (REQ-SW-804).
  const revanche = await loadRevancheClaims(simulationId, stateId);
  // Sporni gradovi sa drugom ustanickom drzavom (REQ-SW-928).
  const disputes = await loadStateDisputes(simulationId, stateId);
  const derived = withRevancheGoals(withDisputeGoals(goals, stateId, disputes), stateId, revanche);
  const bias = resolveGoalBias(withReclaimGoal(derived, stateId, lost.map((city) => city.cityId)));
  await dropHeldClaims(simulationId, stateId, bias);
  await applyUprisingPriorities(simulationId, stateId, bias, lost);
  applyRevanchePriorities(bias, revanche);
  applyDisputePriorities(bias, disputes);
  // Jacanje vojske dok protivnik drzi nase gradove (REQ-SW-926).
  bias.reclaimArmament = await loadReclaimArmament(simulationId, stateId, { lost, revanche });
  if (!(bias.protectKinLean > 0)) return bias;
  // Preferiraj vlastite kin pokrete u grantovima / diplomatiji (REQ-SW-705).
  try {
    const movements = await listKinMovements(simulationId, stateId);
    for (const movement of movements) {
      const current = bias.favorStateScores.get(movement.id) ?? 0;
      bias.favorStateScores.set(movement.id, current + lean(bias.protectKinLean * 20));
    }
  } catch {
    // Nema kin tabele / sponzora — bias ostaje bez pokreta.
  }
  return bias;
}

async function presentStateGoalsForViewer(simulationId, stateId, { canView } = {}) {
  if (!canView) return null;
  const { lost, lostCityIds } = await loadUprisingLosses(simulationId, stateId);
  const revanche = await loadRevancheClaims(simulationId, stateId);
  const armament = await loadReclaimArmament(simulationId, stateId, { lost, revanche });
  const stored = withArmamentGoal(await listStateGoals(stateId), stateId, armament);
  const derived = withDisputeGoals(stored, stateId, await loadStateDisputes(simulationId, stateId));
  const goals = withReclaimGoal(withRevancheGoals(derived, stateId, revanche), stateId, lostCityIds);
  return withNationGoal(goals, stateId, await loadNationGrowth(simulationId, stateId));
}

export {
  loadStateGoalBias,
  presentStateGoalsForViewer,
  refreshCompletedGoals
};
