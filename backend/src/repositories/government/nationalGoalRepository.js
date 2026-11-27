import { all, run } from '../../config/database.js';
import { parseStoredGoalSchedule } from '../../../../shared/government/stateGoalSchedulePolicy.js';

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

async function saveStateGoalSchedule(simulationId, stateId, schedule) {
  if (!schedule?.length) {
    await run('DELETE FROM simulation_state_goal_schedules WHERE state_id = ?;', [stateId]);
    return;
  }
  await run(
    `INSERT INTO simulation_state_goal_schedules (state_id, simulation_id, schedule_json)
     VALUES (?, ?, ?)
     ON CONFLICT(state_id) DO UPDATE SET
       simulation_id = excluded.simulation_id,
       schedule_json = excluded.schedule_json;`,
    [stateId, simulationId, JSON.stringify(schedule)]
  );
}

async function listStateGoalScheduleRows(simulationId) {
  const rows = await all(
    `SELECT s.id AS state_id, s.name, s.player_id, g.schedule_json
       FROM simulation_state_goal_schedules g
       INNER JOIN simulation_states s ON s.id = g.state_id
      WHERE g.simulation_id = ? AND s.absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  return rows.map((row) => ({
    stateId: Number(row.state_id),
    name: row.name,
    hasPlayer: row.player_id !== null && row.player_id !== undefined,
    schedule: parseStoredGoalSchedule(row.schedule_json)
  }));
}

export {
  listActiveStateGoals,
  listStateGoalScheduleRows,
  listStateGoals,
  markGoalCompleted,
  replaceStateGoals,
  saveStateGoalSchedule
};
