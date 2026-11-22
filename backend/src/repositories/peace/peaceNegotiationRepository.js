import { all, run } from '../../config/database.js';

// Pregovori o miru i njihove runde (REQ-SW-609).

function parseIds(text) {
  try {
    const parsed = JSON.parse(text ?? '[]');
    return Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return [];
  }
}

function mapRoundRow(row) {
  return {
    id: Number(row.id),
    negotiationId: Number(row.negotiation_id),
    roundNumber: Number(row.round_number),
    senderStateId: Number(row.sender_state_id),
    senderPlayerId: row.sender_player_id === null ? null : Number(row.sender_player_id),
    body: JSON.parse(row.body_json),
    requiredPlayerIds: parseIds(row.required_player_ids),
    approvedPlayerIds: parseIds(row.approved_player_ids),
    requiredAiStateIds: parseIds(row.required_ai_state_ids),
    aiApprovedStateIds: parseIds(row.ai_approved_state_ids),
    status: row.status,
    note: row.note ?? null,
    createdTurn: Number(row.created_turn),
    answeredTurn: row.answered_turn === null ? null : Number(row.answered_turn)
  };
}

function mapNegotiationRow(row, rounds) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    warId: Number(row.war_id),
    status: row.status,
    resultMessage: row.result_message ?? null,
    openedTurn: Number(row.opened_turn),
    closedTurn: row.closed_turn === null ? null : Number(row.closed_turn),
    rounds
  };
}

async function listRounds(negotiationIds) {
  if (!negotiationIds.length) return new Map();
  const rows = await all(
    `SELECT * FROM simulation_peace_negotiation_rounds WHERE negotiation_id IN (${negotiationIds.map(() => '?').join(', ')})
     ORDER BY negotiation_id ASC, round_number ASC;`,
    negotiationIds
  );
  const byNegotiation = new Map();
  rows.forEach((row) => {
    const round = mapRoundRow(row);
    byNegotiation.set(round.negotiationId, [...(byNegotiation.get(round.negotiationId) ?? []), round]);
  });
  return byNegotiation;
}

async function withRounds(rows) {
  const rounds = await listRounds(rows.map((row) => Number(row.id)));
  return rows.map((row) => mapNegotiationRow(row, rounds.get(Number(row.id)) ?? []));
}

async function findNegotiation(simulationId, negotiationId) {
  const rows = await all('SELECT * FROM simulation_peace_negotiations WHERE simulation_id = ? AND id = ?;', [simulationId, negotiationId]);
  return (await withRounds(rows))[0] ?? null;
}

async function listWarNegotiations(simulationId, warId) {
  const rows = await all('SELECT * FROM simulation_peace_negotiations WHERE simulation_id = ? AND war_id = ? ORDER BY id DESC;', [simulationId, warId]);
  return withRounds(rows);
}

async function listOpenNegotiations(simulationId) {
  const rows = await all("SELECT * FROM simulation_peace_negotiations WHERE simulation_id = ? AND status = 'open' ORDER BY id ASC;", [simulationId]);
  return withRounds(rows);
}

async function insertNegotiation(simulationId, warId, turn) {
  const result = await run('INSERT INTO simulation_peace_negotiations (simulation_id, war_id, opened_turn) VALUES (?, ?, ?);', [simulationId, warId, turn]);
  return Number(result.lastID);
}

async function insertRound(negotiationId, round) {
  const result = await run(
    `INSERT INTO simulation_peace_negotiation_rounds
       (negotiation_id, round_number, sender_state_id, sender_player_id, body_json, required_player_ids, required_ai_state_ids, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      negotiationId, round.roundNumber, round.senderStateId, round.senderPlayerId ?? null, JSON.stringify(round.body),
      JSON.stringify(round.requiredPlayerIds), JSON.stringify(round.requiredAiStateIds), round.createdTurn
    ]
  );
  return Number(result.lastID);
}

async function saveRoundApprovals(roundId, { approvedPlayerIds, aiApprovedStateIds }) {
  await run(
    'UPDATE simulation_peace_negotiation_rounds SET approved_player_ids = ?, ai_approved_state_ids = ? WHERE id = ?;',
    [JSON.stringify(approvedPlayerIds), JSON.stringify(aiApprovedStateIds), roundId]
  );
}

async function closeRound(roundId, { status, note = null, turn }) {
  await run('UPDATE simulation_peace_negotiation_rounds SET status = ?, note = ?, answered_turn = ? WHERE id = ?;', [status, note, turn, roundId]);
}

async function closeNegotiation(negotiationId, { status, resultMessage = null, turn }) {
  await run(
    'UPDATE simulation_peace_negotiations SET status = ?, result_message = ?, closed_turn = ? WHERE id = ?;',
    [status, resultMessage, turn, negotiationId]
  );
}

// Brojevi otvorenih pregovora po ratu (lista ratova, REQ-SW-610).
async function countOpenNegotiationsByWar(simulationId) {
  const rows = await all(
    "SELECT war_id, COUNT(*) AS total FROM simulation_peace_negotiations WHERE simulation_id = ? AND status = 'open' GROUP BY war_id;",
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.war_id), Number(row.total)]));
}

export {
  closeNegotiation,
  closeRound,
  countOpenNegotiationsByWar,
  findNegotiation,
  insertNegotiation,
  insertRound,
  listOpenNegotiations,
  listWarNegotiations,
  saveRoundApprovals
};
