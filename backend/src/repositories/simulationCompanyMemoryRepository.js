import { all, run } from '../config/database.js';

// Memorija agenta: procene, dnevnik odluka i eksperimenti politike (REQ-SW-170).
function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
}

async function getEstimate(companyId, key) {
  const [row] = await all('SELECT value_json FROM simulation_company_estimates WHERE company_id = ? AND estimate_key = ?;', [companyId, key]);
  return row ? parseJson(row.value_json, null) : null;
}

async function listEstimates(companyId, prefix = '') {
  const rows = await all('SELECT estimate_key, value_json, updated_turn FROM simulation_company_estimates WHERE company_id = ? AND estimate_key LIKE ?;', [companyId, `${prefix}%`]);
  return rows.map((row) => ({ key: row.estimate_key, value: parseJson(row.value_json, null), updatedTurn: Number(row.updated_turn) }));
}

async function setEstimate(companyId, key, value, turn) {
  await run(
    `INSERT INTO simulation_company_estimates (company_id, estimate_key, value_json, updated_turn) VALUES (?, ?, ?, ?)
     ON CONFLICT(company_id, estimate_key) DO UPDATE SET value_json = excluded.value_json, updated_turn = excluded.updated_turn;`,
    [companyId, key, JSON.stringify(value), turn]
  );
}

async function insertDecision({ simulationId, companyId, turn, source, actionType, payload, reason, status, rejectionReason = null }) {
  await run(
    `INSERT INTO simulation_company_decisions (simulation_id, company_id, turn, source, action_type, payload_json, reason, status, rejection_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, turn, source, actionType, JSON.stringify(payload ?? {}), reason ?? '', status, rejectionReason]
  );
}

async function listDecisions(companyId, { limit = 50, offset = 0 } = {}) {
  const rows = await all('SELECT * FROM simulation_company_decisions WHERE company_id = ? ORDER BY id DESC LIMIT ? OFFSET ?;', [companyId, limit, offset]);
  return rows.map((row) => ({
    id: Number(row.id), turn: Number(row.turn), source: row.source, actionType: row.action_type, payload: parseJson(row.payload_json, {}),
    reason: row.reason, status: row.status, rejectionReason: row.rejection_reason
  }));
}

function normalizeExperimentRow(row) {
  return {
    id: Number(row.id), companyId: Number(row.company_id), paramKey: row.param_key, oldValue: Number(row.old_value), newValue: Number(row.new_value),
    hypothesis: row.hypothesis, baseline: Number(row.baseline), baselineScore: Number(row.baseline_score), startTurn: Number(row.start_turn),
    endTurn: Number(row.end_turn), status: row.status, result: row.result === null ? null : Number(row.result)
  };
}

async function listExperiments(companyId, limit = 20) {
  const rows = await all('SELECT * FROM simulation_company_experiments WHERE company_id = ? ORDER BY id DESC LIMIT ?;', [companyId, limit]);
  return rows.map(normalizeExperimentRow);
}

async function insertExperiment(experiment) {
  await run(
    `INSERT INTO simulation_company_experiments (company_id, param_key, old_value, new_value, hypothesis, baseline, baseline_score, start_turn, end_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [experiment.companyId, experiment.paramKey, experiment.oldValue, experiment.newValue, experiment.hypothesis, experiment.baseline,
      experiment.baselineScore, experiment.startTurn, experiment.endTurn]
  );
}

async function closeExperiment(experimentId, status, result) {
  await run('UPDATE simulation_company_experiments SET status = ?, result = ? WHERE id = ?;', [status, result, experimentId]);
}

export {
  closeExperiment,
  getEstimate,
  insertDecision,
  insertExperiment,
  listDecisions,
  listEstimates,
  listExperiments,
  setEstimate
};
