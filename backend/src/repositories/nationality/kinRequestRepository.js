import { all, run } from '../../config/database.js';

// Zahtjevi maticne drzave stvorenoj drzavi (REQ-SW-912).
async function insertKinRequest(simulationId, entry) {
  const result = await run(
    `INSERT INTO simulation_kin_requests
       (simulation_id, sponsor_state_id, movement_state_id, kind, target_state_id, war_id, turn_number, accepted, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, entry.sponsorStateId, entry.movementStateId, entry.kind, entry.targetStateId ?? null,
      entry.warId ?? null, entry.turnNumber, entry.accepted ? 1 : 0, entry.reason ?? ''
    ]
  );
  return Number(result.lastID);
}

function mapRow(row) {
  return {
    id: Number(row.id),
    movementStateId: Number(row.movement_state_id),
    kind: row.kind,
    targetStateId: row.target_state_id === null ? null : Number(row.target_state_id),
    warId: row.war_id === null ? null : Number(row.war_id),
    turnNumber: Number(row.turn_number),
    accepted: Number(row.accepted) === 1,
    reason: row.reason ?? ''
  };
}

// Zahtjevi koje je sponzor slao svojim stvorenim drzavama, najnoviji prvi.
async function listKinRequests(simulationId, sponsorStateId, limit = 20) {
  const rows = await all(
    `SELECT * FROM simulation_kin_requests WHERE simulation_id = ? AND sponsor_state_id = ? ORDER BY id DESC LIMIT ?;`,
    [simulationId, sponsorStateId, limit]
  );
  return rows.map(mapRow);
}

// Zahtjevi jednoj stvorenoj drzavi od datog poteza (zamor od cestih zahtjeva).
async function listMovementRequestsSince(simulationId, movementStateId, fromTurn) {
  const rows = await all(
    'SELECT * FROM simulation_kin_requests WHERE simulation_id = ? AND movement_state_id = ? AND turn_number >= ? ORDER BY id;',
    [simulationId, movementStateId, fromTurn]
  );
  return rows.map(mapRow);
}

export { insertKinRequest, listKinRequests, listMovementRequestsSince };
