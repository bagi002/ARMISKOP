import { all, run } from '../config/database.js';

// Zauzimanje sjedista (REQ-SW-583).
async function listSeatClaims(simulationId) {
  const rows = await all(
    'SELECT id, claimed_client_id, last_seen_at FROM simulation_players WHERE simulation_id = ? ORDER BY seat_order ASC, id ASC;',
    [simulationId]
  );
  return rows.map((row) => ({ playerId: Number(row.id), claimedClientId: row.claimed_client_id ?? null, lastSeenAt: row.last_seen_at === null ? null : Number(row.last_seen_at) }));
}

async function saveSeatClaim(simulationId, playerId, clientId, now) {
  await run('UPDATE simulation_players SET claimed_client_id = ?, last_seen_at = ? WHERE simulation_id = ? AND id = ?;', [clientId, now, simulationId, playerId]);
}

async function touchSeatClaim(simulationId, playerId, clientId, now) {
  await run(
    'UPDATE simulation_players SET last_seen_at = ? WHERE simulation_id = ? AND id = ? AND claimed_client_id = ?;',
    [now, simulationId, playerId, clientId]
  );
}

async function clearSeatClaim(simulationId, playerId, clientId) {
  await run(
    'UPDATE simulation_players SET claimed_client_id = NULL, last_seen_at = NULL WHERE simulation_id = ? AND id = ? AND claimed_client_id = ?;',
    [simulationId, playerId, clientId]
  );
}

// Jedan racunar drzi jedno sjediste (REQ-SW-617): novo zauzimanje oslobadja ostala sjedista istog klijenta.
async function clearOtherSeatClaims(simulationId, clientId, keepPlayerId) {
  await run(
    'UPDATE simulation_players SET claimed_client_id = NULL, last_seen_at = NULL WHERE simulation_id = ? AND claimed_client_id = ? AND id <> ?;',
    [simulationId, clientId, keepPlayerId]
  );
}

export { clearOtherSeatClaims, clearSeatClaim, listSeatClaims, saveSeatClaim, touchSeatClaim };
