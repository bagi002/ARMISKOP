import { all, run } from '../../config/database.js';

const SINGLETON_COLLAPSE_DELAY_TURNS = 5;

async function findCollapseSchedule(simulationId, confederationStateId) {
  const [row] = await all(
    `SELECT simulation_id, confederation_state_id, collapse_turn, created_turn
       FROM simulation_confederation_collapse_schedule
      WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
  if (!row) return null;
  return {
    simulationId: Number(row.simulation_id),
    confederationStateId: Number(row.confederation_state_id),
    collapseTurn: Number(row.collapse_turn),
    createdTurn: Number(row.created_turn)
  };
}

async function upsertCollapseSchedule(simulationId, confederationStateId, collapseTurn, createdTurn) {
  await run(
    `INSERT INTO simulation_confederation_collapse_schedule (
       simulation_id, confederation_state_id, collapse_turn, created_turn
     ) VALUES (?, ?, ?, ?)
     ON CONFLICT (simulation_id, confederation_state_id) DO UPDATE SET
       collapse_turn = excluded.collapse_turn,
       created_turn = excluded.created_turn;`,
    [simulationId, confederationStateId, collapseTurn, createdTurn]
  );
}

async function clearCollapseSchedule(simulationId, confederationStateId) {
  await run(
    `DELETE FROM simulation_confederation_collapse_schedule
      WHERE simulation_id = ? AND confederation_state_id = ?;`,
    [simulationId, confederationStateId]
  );
}

async function listDueCollapseSchedules(simulationId, turnNumber) {
  const rows = await all(
    `SELECT simulation_id, confederation_state_id, collapse_turn, created_turn
       FROM simulation_confederation_collapse_schedule
      WHERE simulation_id = ? AND collapse_turn <= ?;`,
    [simulationId, turnNumber]
  );
  return rows.map((row) => ({
    simulationId: Number(row.simulation_id),
    confederationStateId: Number(row.confederation_state_id),
    collapseTurn: Number(row.collapse_turn),
    createdTurn: Number(row.created_turn)
  }));
}

export {
  SINGLETON_COLLAPSE_DELAY_TURNS,
  clearCollapseSchedule,
  findCollapseSchedule,
  listDueCollapseSchedules,
  upsertCollapseSchedule
};
