import { all, run } from '../config/database.js';

function mapPlayerRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    color: row.color ?? null,
    seatOrder: Number(row.seat_order ?? 0)
  };
}

async function assignCreationPlayers(simulationId, payload, entries) {
  if (payload.mode !== 'multiplayer') return;
  const playerIds = [];
  for (const player of payload.players) {
    const insert = await run(
      'INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, ?, ?, ?);',
      [simulationId, player.name, player.color, player.seatOrder]
    );
    playerIds.push(Number(insert.lastID));
  }
  for (const entry of entries) {
    const playerId = playerIds[payload.statePlayerIndexes[entry.creationIndex]];
    const stateIds = entry.groupStateId ? [entry.stateId, entry.groupStateId] : [entry.stateId];
    for (const stateId of stateIds) {
      await run('UPDATE simulation_states SET player_id = ? WHERE id = ? AND simulation_id = ?;', [playerId, stateId, simulationId]);
    }
  }
}

async function getSimulationMode(simulationId) {
  const [row] = await all('SELECT mode FROM simulations WHERE id = ?;', [simulationId]);
  return row ? row.mode ?? 'single' : null;
}

async function listSimulationPlayers(simulationId) {
  const rows = await all(
    'SELECT id, name, color, seat_order FROM simulation_players WHERE simulation_id = ? ORDER BY seat_order ASC, id ASC;',
    [simulationId]
  );
  return rows.map(mapPlayerRow);
}

async function findSimulationPlayer(simulationId, playerId) {
  const [row] = await all(
    'SELECT id, name, color, seat_order FROM simulation_players WHERE simulation_id = ? AND id = ?;',
    [simulationId, playerId]
  );
  return row ? mapPlayerRow(row) : null;
}

async function mapStatePlayers(simulationId) {
  const rows = await all(
    'SELECT id, player_id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0;',
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.id), row.player_id === null ? null : Number(row.player_id)]));
}

async function mapStateNames(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

export {
  mapStateNames,
  assignCreationPlayers,
  findSimulationPlayer,
  getSimulationMode,
  listSimulationPlayers,
  mapStatePlayers
};
