import { all, run } from '../../config/database.js';

function presentGoal(row) {
  let params = {};
  try {
    params = JSON.parse(row.params_json || '{}');
  } catch {
    params = {};
  }
  return {
    id: Number(row.id),
    stateId: Number(row.state_id),
    kind: row.kind,
    priority: Number(row.priority),
    params,
    status: row.status
  };
}

async function listStateGoals(stateId) {
  const rows = await all(
    `SELECT id, state_id, kind, priority, params_json, status
     FROM simulation_state_goals
     WHERE state_id = ?
     ORDER BY priority ASC, id ASC;`,
    [stateId]
  );
  return rows.map(presentGoal);
}

async function listActiveStateGoals(stateId) {
  return (await listStateGoals(stateId)).filter((goal) => goal.status === 'active');
}

async function replaceStateGoals(simulationId, stateId, goals) {
  await run('DELETE FROM simulation_state_goals WHERE state_id = ?;', [stateId]);
  for (const goal of goals) {
    await run(
      `INSERT INTO simulation_state_goals (simulation_id, state_id, kind, priority, params_json, status)
       VALUES (?, ?, ?, ?, ?, 'active');`,
      [simulationId, stateId, goal.kind, goal.priority, JSON.stringify(goal.params ?? {})]
    );
  }
}

async function markGoalCompleted(goalId) {
  await run(
    `UPDATE simulation_state_goals SET status = 'completed' WHERE id = ? AND status = 'active';`,
    [goalId]
  );
}

export {
  listActiveStateGoals,
  listStateGoals,
  markGoalCompleted,
  replaceStateGoals
};
