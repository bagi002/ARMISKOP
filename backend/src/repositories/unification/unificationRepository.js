import { all, run } from '../../config/database.js';

// Ponude i zapisi ujedinjenja (REQ-SW-643).
function mapRow(row) {
  return {
    id: Number(row.id),
    hostStateId: Number(row.host_state_id),
    absorbedStateId: Number(row.absorbed_state_id),
    hostName: row.host_name,
    absorbedName: row.absorbed_name,
    status: row.status,
    createdTurn: Number(row.created_turn),
    deadlineTurn: Number(row.deadline_turn),
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    resultNote: row.result_note ?? null
  };
}

async function insertUnification(simulationId, { host, absorbed, createdTurn, deadlineTurn }) {
  const result = await run(
    `INSERT INTO simulation_unifications
       (simulation_id, host_state_id, absorbed_state_id, host_name, absorbed_name, created_turn, deadline_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, host.id, absorbed.id, host.name, absorbed.name, createdTurn, deadlineTurn]
  );
  return Number(result.lastID);
}

async function findUnification(simulationId, id) {
  const [row] = await all('SELECT * FROM simulation_unifications WHERE simulation_id = ? AND id = ?;', [simulationId, id]);
  return row ? mapRow(row) : null;
}

async function listPendingUnifications(simulationId) {
  const rows = await all("SELECT * FROM simulation_unifications WHERE simulation_id = ? AND status = 'pending' ORDER BY id;", [simulationId]);
  return rows.map(mapRow);
}

async function listStateUnifications(simulationId, stateId) {
  const rows = await all(
    `SELECT * FROM simulation_unifications WHERE simulation_id = ? AND (host_state_id = ? OR absorbed_state_id = ?)
     ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 20;`,
    [simulationId, stateId, stateId]
  );
  return rows.map(mapRow);
}

async function resolveUnification(id, status, turn, note) {
  await run(
    "UPDATE simulation_unifications SET status = ?, resolved_turn = ?, result_note = ? WHERE id = ? AND status = 'pending';",
    [status, turn, note, id]
  );
}

// Ponude pripojene drzave vise ne vaze; domacin moze nastaviti sa drugima.
async function withdrawUnificationsOf(simulationId, stateId, exceptId, turn) {
  await run(
    `UPDATE simulation_unifications SET status = 'withdrawn', resolved_turn = ?, result_note = 'Drzava se ujedinila sa drugom'
     WHERE simulation_id = ? AND status = 'pending' AND id <> ? AND (host_state_id = ? OR absorbed_state_id = ?);`,
    [turn, simulationId, exceptId, stateId, stateId]
  );
}

// Igraci koji su ujedinjenjem ostali bez ijedne drzave (ne cekaju se za potez).
async function listPlayersWithoutState(simulationId) {
  const rows = await all(
    `SELECT DISTINCT u.absorbed_player_id AS id FROM simulation_unifications u
     WHERE u.simulation_id = ? AND u.status = 'accepted' AND u.absorbed_player_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM simulation_states s
         WHERE s.simulation_id = u.simulation_id AND s.player_id = u.absorbed_player_id AND s.absorbed_into_state_id IS NULL);`,
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.id)));
}

// Nazivi pripojenih drzava za istoriju odnosa i ponuda.
async function listFormerStates(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NOT NULL;', [simulationId]);
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

export {
  findUnification,
  insertUnification,
  listFormerStates,
  listPendingUnifications,
  listPlayersWithoutState,
  listStateUnifications,
  resolveUnification,
  withdrawUnificationsOf
};
