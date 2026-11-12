import { all, run } from '../../config/database.js';
import { relationPair } from '../../../../shared/diplomacy/index.js';

// Sklopljeni sporazumi (REQ-SW-364..367); par drzava je uvijek uredjen (state_a_id < state_b_id).
function parseJson(value, fallback) {
  try {
    return JSON.parse(value ?? '');
  } catch {
    return fallback;
  }
}

function mapTreatyRow(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    stateAId: Number(row.state_a_id),
    stateBId: Number(row.state_b_id),
    granteeStateId: row.grantee_state_id === null ? null : Number(row.grantee_state_id),
    terms: parseJson(row.terms_json, {}),
    startTurn: Number(row.start_turn),
    endTurn: row.end_turn === null ? null : Number(row.end_turn),
    noticeTurn: row.notice_turn === null ? null : Number(row.notice_turn),
    status: row.status,
    endedTurn: row.ended_turn === null ? null : Number(row.ended_turn),
    endReason: row.end_reason ?? null
  };
}

async function listActiveTreaties(simulationId) {
  const rows = await all("SELECT * FROM simulation_treaties WHERE simulation_id = ? AND status = 'active' ORDER BY id;", [simulationId]);
  return rows.map(mapTreatyRow);
}

async function listStateTreaties(simulationId, stateId, limit = 30) {
  const rows = await all(
    `SELECT * FROM simulation_treaties WHERE simulation_id = ? AND (state_a_id = ? OR state_b_id = ?)
     ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id DESC LIMIT ?;`,
    [simulationId, stateId, stateId, limit]
  );
  return rows.map(mapTreatyRow);
}

async function findTreaty(simulationId, treatyId) {
  const [row] = await all('SELECT * FROM simulation_treaties WHERE simulation_id = ? AND id = ?;', [simulationId, treatyId]);
  return row ? mapTreatyRow(row) : null;
}

async function findActiveTreaty(simulationId, kind, left, right) {
  const [a, b] = relationPair(left, right);
  const [row] = await all(
    "SELECT * FROM simulation_treaties WHERE simulation_id = ? AND kind = ? AND state_a_id = ? AND state_b_id = ? AND status = 'active' LIMIT 1;",
    [simulationId, kind, a, b]
  );
  return row ? mapTreatyRow(row) : null;
}

async function insertTreaty(simulationId, treaty) {
  const [a, b] = relationPair(treaty.stateAId, treaty.stateBId);
  const result = await run(
    `INSERT INTO simulation_treaties
       (simulation_id, kind, state_a_id, state_b_id, parties_json, grantee_state_id, terms_json, offer_id, start_turn, end_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, treaty.kind, a, b, JSON.stringify([a, b]), treaty.granteeStateId ?? null,
      JSON.stringify(treaty.terms ?? {}), treaty.offerId ?? null, treaty.startTurn, treaty.endTurn ?? null
    ]
  );
  return Number(result.lastID);
}

async function endTreaty(treatyId, status, turn, reason) {
  await run(
    "UPDATE simulation_treaties SET status = ?, ended_turn = ?, end_reason = ? WHERE id = ? AND status = 'active';",
    [status, turn, reason, treatyId]
  );
}

async function setTreatyNotice(treatyId, noticeTurn, endTurn) {
  await run('UPDATE simulation_treaties SET notice_turn = ?, end_turn = ? WHERE id = ?;', [noticeTurn, endTurn, treatyId]);
}

export { endTreaty, findActiveTreaty, findTreaty, insertTreaty, listActiveTreaties, listStateTreaties, mapTreatyRow, setTreatyNotice };
