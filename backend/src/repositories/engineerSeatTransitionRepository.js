import { all, run } from '../config/database.js';

// Potez od kog partija radi po limitu fabrike (REQ-SW-1636); upisuje se samo jednom.
async function findSeatTransitionStart(simulationId) {
  const [row] = await all('SELECT start_turn FROM simulation_engineer_seat_transitions WHERE simulation_id = ?;', [simulationId]);
  return row ? Number(row.start_turn) : null;
}

async function ensureSeatTransitionStart(simulationId, turnNumber) {
  await run('INSERT OR IGNORE INTO simulation_engineer_seat_transitions (simulation_id, start_turn) VALUES (?, ?);', [
    simulationId, turnNumber
  ]);
  return findSeatTransitionStart(simulationId);
}

export { ensureSeatTransitionStart, findSeatTransitionStart };
