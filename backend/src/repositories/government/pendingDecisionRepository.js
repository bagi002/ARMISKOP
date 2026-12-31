import { all, run } from '../../config/database.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';

// Odluke koje cekaju potvrdu GM-a ili vlasnika drzave (REQ-SW-378).
function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function mapDecisionRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    stateId: Number(row.state_id),
    stateName: row.state_name ?? null,
    post: row.post,
    postFilled: Boolean(row.post_filled),
    optionKey: row.option_key,
    kind: row.kind,
    payload: parseJson(row.payload_json, {}),
    summary: row.summary,
    createdTurn: Number(row.created_turn),
    expiresTurn: Number(row.expires_turn),
    status: row.status,
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    resultNote: row.result_note ?? null
  };
}

const SELECT_DECISIONS = `SELECT d.*, s.name AS state_name,
    CASE WHEN g.engineer_id IS NOT NULL THEN 1 ELSE 0 END AS post_filled
  FROM simulation_pending_decisions d
  JOIN simulation_states s ON s.id = d.state_id
  LEFT JOIN simulation_government_posts g ON g.state_id = d.state_id AND g.post = d.post`;

async function insertPendingDecision({ simulationId, stateId, post, optionKey, kind, payload, summary, createdTurn, expiresTurn }) {
  const result = await run(
    `INSERT INTO simulation_pending_decisions
       (simulation_id, state_id, post, option_key, kind, payload_json, summary, created_turn, expires_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, post, optionKey, kind, JSON.stringify(payload ?? {}), summary ?? '', createdTurn, expiresTurn]
  );
  return Number(result.lastID);
}

async function findPendingDecision(simulationId, decisionId) {
  const [row] = await all(`${SELECT_DECISIONS} WHERE d.simulation_id = ? AND d.id = ?;`, [simulationId, decisionId]);
  return row ? mapDecisionRow(row) : null;
}

async function listStatePendingDecisions(stateId, { limit = 10 } = {}) {
  const pending = await all(
    `${SELECT_DECISIONS} WHERE d.state_id = ? AND d.status = ? ORDER BY d.id;`,
    [stateId, PENDING_DECISION_STATUS.PENDING]
  );
  const recent = await all(
    `${SELECT_DECISIONS} WHERE d.state_id = ? AND d.status <> ? ORDER BY d.id DESC LIMIT ?;`,
    [stateId, PENDING_DECISION_STATUS.PENDING, limit]
  );
  return { pending: pending.map(mapDecisionRow), recent: recent.map(mapDecisionRow) };
}

async function listOpenDecisionsByKind(simulationId, kind) {
  const rows = await all(`${SELECT_DECISIONS} WHERE d.simulation_id = ? AND d.kind = ? AND d.status = ? ORDER BY d.id;`, [simulationId, kind, PENDING_DECISION_STATUS.PENDING]);
  return rows.map(mapDecisionRow);
}

async function listOpenPendingDecisions(simulationId) {
  const rows = await all(
    `${SELECT_DECISIONS} WHERE d.simulation_id = ? AND d.status = ? ORDER BY d.id;`,
    [simulationId, PENDING_DECISION_STATUS.PENDING]
  );
  return rows.map(mapDecisionRow);
}

// Odluke jedne vrste napravljene od poteza fromTurn, u svim statusima (pauza ponuda mira, REQ-SW-472).
async function listDecisionsByKindSince(simulationId, kind, fromTurn) {
  const rows = await all(`${SELECT_DECISIONS} WHERE d.simulation_id = ? AND d.kind = ? AND d.created_turn >= ? ORDER BY d.id;`, [simulationId, kind, fromTurn]);
  return rows.map(mapDecisionRow);
}

async function resolvePendingDecision(decisionId, { status, turnNumber, note = null }) {
  await run(
    'UPDATE simulation_pending_decisions SET status = ?, resolved_turn = ?, result_note = ? WHERE id = ? AND status = ?;',
    [status, turnNumber, note, decisionId, PENDING_DECISION_STATUS.PENDING]
  );
}

// Otvorene odluke jedne vrste za funkciju zatvaraju se same kad razlog prestane (REQ-SW-1510).
async function closePostDecisions({ stateId, post, kind, turnNumber, note }) {
  await run(
    `UPDATE simulation_pending_decisions SET status = ?, resolved_turn = ?, result_note = ?
     WHERE state_id = ? AND post = ? AND kind = ? AND status = ?;`,
    [PENDING_DECISION_STATUS.CONFIRMED, turnNumber, note, stateId, post, kind, PENDING_DECISION_STATUS.PENDING]
  );
}

async function deferPendingDecision(decisionId, expiresTurn) {
  await run(
    'UPDATE simulation_pending_decisions SET expires_turn = ? WHERE id = ? AND status = ?;',
    [expiresTurn, decisionId, PENDING_DECISION_STATUS.PENDING]
  );
}

// Istice tek pri ulasku u potez strogo poslije expires_turn (REQ-SW-534).
async function expirePendingDecisions(simulationId, turnNumber) {
  await run(
    `UPDATE simulation_pending_decisions SET status = ?, resolved_turn = ?, result_note = 'Nije potvrđena na vrijeme.'
     WHERE simulation_id = ? AND status = ? AND expires_turn < ?;`,
    [PENDING_DECISION_STATUS.EXPIRED, turnNumber, simulationId, PENDING_DECISION_STATUS.PENDING, turnNumber]
  );
}

export {
  closePostDecisions,
  deferPendingDecision,
  expirePendingDecisions,
  findPendingDecision,
  insertPendingDecision,
  listDecisionsByKindSince,
  listOpenDecisionsByKind,
  listOpenPendingDecisions,
  listStatePendingDecisions,
  resolvePendingDecision
};
