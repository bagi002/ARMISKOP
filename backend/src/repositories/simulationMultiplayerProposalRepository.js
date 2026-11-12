import { all, run } from '../config/database.js';

function parseIds(text) {
  try {
    const parsed = JSON.parse(text ?? '[]');
    return Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return [];
  }
}

function mapProposalRow(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    payload: JSON.parse(row.payload_json),
    summary: row.summary,
    proposerPlayerId: Number(row.proposer_player_id),
    requiredPlayerIds: parseIds(row.required_player_ids),
    approvedPlayerIds: parseIds(row.approved_player_ids),
    status: row.status,
    resultMessage: row.result_message ?? null,
    createdTurn: Number(row.created_turn),
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    createdAt: row.created_at
  };
}

const SELECT_COLUMNS = `id, kind, payload_json, summary, proposer_player_id, required_player_ids, approved_player_ids,
  status, result_message, created_turn, resolved_turn, created_at`;

async function insertProposal(simulationId, proposal) {
  const insert = await run(
    `INSERT INTO simulation_multiplayer_proposals
       (simulation_id, kind, payload_json, summary, proposer_player_id, required_player_ids, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId,
      proposal.kind,
      JSON.stringify(proposal.payload),
      proposal.summary,
      proposal.proposerPlayerId,
      JSON.stringify(proposal.requiredPlayerIds),
      proposal.createdTurn
    ]
  );
  return findProposal(simulationId, Number(insert.lastID));
}

async function findProposal(simulationId, proposalId) {
  const [row] = await all(
    `SELECT ${SELECT_COLUMNS} FROM simulation_multiplayer_proposals WHERE simulation_id = ? AND id = ?;`,
    [simulationId, proposalId]
  );
  return row ? mapProposalRow(row) : null;
}

async function listRecentProposals(simulationId, limit = 40) {
  const rows = await all(
    `SELECT ${SELECT_COLUMNS} FROM simulation_multiplayer_proposals
     WHERE simulation_id = ?
     ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC
     LIMIT ?;`,
    [simulationId, limit]
  );
  return rows.map(mapProposalRow);
}

async function saveApprovals(simulationId, proposalId, approvedPlayerIds) {
  await run(
    'UPDATE simulation_multiplayer_proposals SET approved_player_ids = ? WHERE simulation_id = ? AND id = ?;',
    [JSON.stringify(approvedPlayerIds), simulationId, proposalId]
  );
}

async function resolveProposal(simulationId, proposalId, { status, resultMessage = null, turn }) {
  await run(
    `UPDATE simulation_multiplayer_proposals
     SET status = ?, result_message = ?, resolved_turn = ?
     WHERE simulation_id = ? AND id = ? AND status = 'pending';`,
    [status, resultMessage, turn, simulationId, proposalId]
  );
}

export { findProposal, insertProposal, listRecentProposals, resolveProposal, saveApprovals };
