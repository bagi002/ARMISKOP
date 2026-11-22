import { all, run } from '../config/database.js';
import { normalizeGameMode, resolveModeCapabilities } from '../../../shared/game/gameModes.js';

function mapPlayerRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    color: row.color ?? null,
    seatOrder: Number(row.seat_order ?? 0),
    confederationTakeoverUsed: Boolean(row.confederation_takeover_used)
  };
}

async function assignStatePlayer(simulationId, stateId, playerId) {
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ? AND simulation_id = ?;', [playerId, stateId, simulationId]);
}

// Dodjela igraca drzavama (REQ-SW-612): ownershipByKey po layout kljucu (s0 / s0m2);
// bez kljuca, playerIndex na top-level znaci samo KF ili standardnu drzavu (clanice ostaju AI).
async function assignCreationPlayers(simulationId, payload, entries) {
  if (!resolveModeCapabilities(payload.mode).usesSeats) return;
  const playerIds = [];
  for (const player of payload.players) {
    const insert = await run(
      'INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, ?, ?, ?);',
      [simulationId, player.name, player.color, player.seatOrder]
    );
    playerIds.push(Number(insert.lastID));
  }

  if (payload.ownershipByKey) {
    const byKey = new Map();
    for (const entry of entries) {
      byKey.set(entry.key, entry.stateId);
      if (entry.groupKey && entry.groupStateId) byKey.set(entry.groupKey, entry.groupStateId);
    }
    for (const [key, playerIndex] of Object.entries(payload.ownershipByKey)) {
      if (playerIndex === null || playerIndex === undefined) continue;
      const stateId = byKey.get(key);
      if (!stateId) continue;
      await assignStatePlayer(simulationId, stateId, playerIds[playerIndex]);
    }
    return;
  }

  const assignedConfederation = new Set();
  for (const entry of entries) {
    const playerIndex = payload.statePlayerIndexes[entry.creationIndex];
    if (playerIndex === null || playerIndex === undefined) continue;
    const playerId = playerIds[playerIndex];
    if (entry.groupStateId) {
      if (assignedConfederation.has(entry.groupStateId)) continue;
      assignedConfederation.add(entry.groupStateId);
      await assignStatePlayer(simulationId, entry.groupStateId, playerId);
      continue;
    }
    await assignStatePlayer(simulationId, entry.stateId, playerId);
  }
}

async function getSimulationMode(simulationId) {
  const [row] = await all('SELECT mode FROM simulations WHERE id = ?;', [simulationId]);
  return row ? normalizeGameMode(row.mode) : null;
}

async function listSimulationPlayers(simulationId) {
  const rows = await all(
    `SELECT id, name, color, seat_order, COALESCE(confederation_takeover_used, 0) AS confederation_takeover_used
     FROM simulation_players WHERE simulation_id = ? ORDER BY seat_order ASC, id ASC;`,
    [simulationId]
  );
  return rows.map(mapPlayerRow);
}

async function findSimulationPlayer(simulationId, playerId) {
  const [row] = await all(
    `SELECT id, name, color, seat_order, COALESCE(confederation_takeover_used, 0) AS confederation_takeover_used
     FROM simulation_players WHERE simulation_id = ? AND id = ?;`,
    [simulationId, playerId]
  );
  return row ? mapPlayerRow(row) : null;
}

async function mapStatePlayers(simulationId) {
  const rows = await all(
    'SELECT id, player_id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.id), row.player_id === null ? null : Number(row.player_id)]));
}

async function mapStateNames(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

async function markConfederationTakeoverUsed(simulationId, playerId) {
  await run(
    'UPDATE simulation_players SET confederation_takeover_used = 1 WHERE simulation_id = ? AND id = ?;',
    [simulationId, playerId]
  );
}

export {
  mapStateNames,
  assignCreationPlayers,
  findSimulationPlayer,
  getSimulationMode,
  listSimulationPlayers,
  mapStatePlayers,
  markConfederationTakeoverUsed
};
