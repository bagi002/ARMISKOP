import { all, run } from '../../config/database.js';

// Ciljevi generala (REQ-SW-390): prioritet 1 je najvazniji.
function parseJson(value) {
  try {
    return JSON.parse(value ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function mapGoal(row) {
  return {
    id: Number(row.id),
    armyId: Number(row.army_id),
    stateId: Number(row.state_id),
    priority: Number(row.priority),
    kind: row.kind,
    params: parseJson(row.params_json),
    createdTurn: Number(row.created_turn),
    setBy: row.set_by ?? 'gm'
  };
}

async function listArmyGoals(armyId) {
  const rows = await all('SELECT * FROM simulation_general_goals WHERE army_id = ? ORDER BY priority ASC, id ASC;', [armyId]);
  return rows.map(mapGoal);
}

async function findArmyGoal(armyId, goalId) {
  const [row] = await all('SELECT * FROM simulation_general_goals WHERE army_id = ? AND id = ?;', [armyId, goalId]);
  return row ? mapGoal(row) : null;
}

async function insertArmyGoal({ simulationId, stateId, armyId, kind, params, turnNumber, setBy = 'gm' }) {
  const [row] = await all('SELECT COALESCE(MAX(priority), 0) AS top FROM simulation_general_goals WHERE army_id = ?;', [armyId]);
  const result = await run(
    `INSERT INTO simulation_general_goals (simulation_id, state_id, army_id, priority, kind, params_json, created_turn, set_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, armyId, Number(row?.top ?? 0) + 1, kind, JSON.stringify(params), turnNumber, setBy]
  );
  return Number(result.lastID);
}

// Ministar odbrane mijenja cijelu listu (REQ-SW-407); goals su vec normalizovani, redom prioriteta.
async function replaceArmyGoals({ simulationId, stateId, armyId, goals, turnNumber, setBy }) {
  await run('DELETE FROM simulation_general_goals WHERE army_id = ?;', [armyId]);
  for (const goal of goals) {
    await insertArmyGoal({ simulationId, stateId, armyId, kind: goal.kind, params: goal.params, turnNumber, setBy });
  }
}

// Svaka izmjena GM-a preuzima ciljeve vojske od ministra.
async function markArmyGoalsByGm(armyId) {
  await run("UPDATE simulation_general_goals SET set_by = 'gm' WHERE army_id = ?;", [armyId]);
}

async function updateArmyGoalParams(goalId, params) {
  await run('UPDATE simulation_general_goals SET params_json = ? WHERE id = ?;', [JSON.stringify(params), goalId]);
}

async function renumberGoals(goals) {
  for (const [index, goal] of goals.entries()) {
    await run('UPDATE simulation_general_goals SET priority = ? WHERE id = ?;', [index + 1, goal.id]);
  }
}

async function deleteArmyGoal(armyId, goalId) {
  await run('DELETE FROM simulation_general_goals WHERE army_id = ? AND id = ?;', [armyId, goalId]);
  await renumberGoals(await listArmyGoals(armyId));
}

// direction: 'up' (veci prioritet) ili 'down'.
async function moveArmyGoal(armyId, goalId, direction) {
  const goals = await listArmyGoals(armyId);
  const index = goals.findIndex((goal) => goal.id === Number(goalId));
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= goals.length) return;
  [goals[index], goals[target]] = [goals[target], goals[index]];
  await renumberGoals(goals);
}

export {
  deleteArmyGoal, findArmyGoal, insertArmyGoal, listArmyGoals, markArmyGoalsByGm, moveArmyGoal, replaceArmyGoals, updateArmyGoalParams
};
