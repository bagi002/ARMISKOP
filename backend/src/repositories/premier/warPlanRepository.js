import { all, run } from '../../config/database.js';

// Rat u pripremi (REQ-SW-474): meta i potez od kojeg premijer predlaze objavu; null kada nema plana.
async function loadWarPlan(stateId) {
  const [row] = await all('SELECT war_plan_target_id, war_plan_ready_turn FROM simulation_states WHERE id = ?;', [stateId]);
  if (!row || row.war_plan_target_id === null || row.war_plan_target_id === undefined) return null;
  return { targetId: Number(row.war_plan_target_id), readyTurn: Number(row.war_plan_ready_turn) || 0 };
}

async function saveWarPlan(stateId, { targetId, readyTurn }) {
  await run('UPDATE simulation_states SET war_plan_target_id = ?, war_plan_ready_turn = ? WHERE id = ?;', [targetId, readyTurn, stateId]);
}

async function clearWarPlan(stateId) {
  await run('UPDATE simulation_states SET war_plan_target_id = NULL, war_plan_ready_turn = NULL WHERE id = ?;', [stateId]);
}

export { clearWarPlan, loadWarPlan, saveWarPlan };
