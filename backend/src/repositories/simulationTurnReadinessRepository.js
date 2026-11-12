import { all, run } from '../config/database.js';

async function findTurnNumber(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  if (!row) throw Object.assign(new Error('Simulacija nije pronadjena.'), { statusCode: 404 });
  return Number(row.turn_number ?? 0);
}

async function markPlayerReady(simulationId, playerId, turnNumber) {
  await run(
    'INSERT OR IGNORE INTO simulation_turn_readiness (simulation_id, player_id, turn_number) VALUES (?, ?, ?);',
    [simulationId, playerId, turnNumber]
  );
}

async function clearPlayerReady(simulationId, playerId, turnNumber) {
  await run(
    'DELETE FROM simulation_turn_readiness WHERE simulation_id = ? AND player_id = ? AND turn_number = ?;',
    [simulationId, playerId, turnNumber]
  );
}

async function listReadyPlayerIds(simulationId, turnNumber) {
  const rows = await all(
    'SELECT player_id FROM simulation_turn_readiness WHERE simulation_id = ? AND turn_number = ?;',
    [simulationId, turnNumber]
  );
  return rows.map((row) => Number(row.player_id));
}

export { clearPlayerReady, findTurnNumber, listReadyPlayerIds, markPlayerReady };
