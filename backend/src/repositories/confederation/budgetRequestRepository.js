import { all, run } from '../../config/database.js';
import { BUDGET_REQUEST_KIND } from '../../../../shared/confederation/budgetRequestPolicy.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';

// Zahtjevi KF za republicke budzete (REQ-SW-856..858) cuvaju se kao odluke clanice (simulation_pending_decisions).
function parsePayload(text) {
  try {
    return JSON.parse(text) ?? {};
  } catch {
    return {};
  }
}

function mapRow(row) {
  return {
    id: Number(row.id),
    stateId: Number(row.state_id),
    status: row.status,
    createdTurn: Number(row.created_turn),
    resolvedTurn: row.resolved_turn === null ? null : Number(row.resolved_turn),
    summary: row.summary ?? null,
    payload: parsePayload(row.payload_json)
  };
}

// Posljednja primljena preporuka republike koja jos vazi (ili null).
async function findActiveBudgetRequest(simulationId, memberId, turnNumber) {
  const rows = await all(
    `SELECT * FROM simulation_pending_decisions
      WHERE simulation_id = ? AND state_id = ? AND kind = ? AND status = ?
      ORDER BY id DESC LIMIT 1;`,
    [simulationId, memberId, BUDGET_REQUEST_KIND, PENDING_DECISION_STATUS.CONFIRMED]
  );
  const request = rows[0] ? mapRow(rows[0]) : null;
  return request && Number(request.payload.validUntilTurn) >= Number(turnNumber) ? request : null;
}

// Posljednja preporuka republici, bez obzira na vaznost (Ekonomija republike, REQ-SW-880), ili null.
async function findLatestMemberBudgetRequest(simulationId, memberId) {
  const rows = await all(
    'SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND state_id = ? AND kind = ? ORDER BY id DESC LIMIT 1;',
    [simulationId, memberId, BUDGET_REQUEST_KIND]
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

// Svi zahtjevi jedne KF (za posljedice i preskakanje otvorenih).
async function listConfederationBudgetRequests(simulationId, confederationId) {
  const rows = await all(
    `SELECT * FROM simulation_pending_decisions
      WHERE simulation_id = ? AND kind = ? AND CAST(json_extract(payload_json, '$.confederationId') AS INTEGER) = ?
      ORDER BY id;`,
    [simulationId, BUDGET_REQUEST_KIND, Number(confederationId)]
  );
  return rows.map(mapRow);
}

// Svi zahtjevi u partiji (provjera ispunjenja po potezu, REQ-SW-876).
async function listSimulationBudgetRequests(simulationId) {
  const rows = await all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ? ORDER BY id;', [simulationId, BUDGET_REQUEST_KIND]);
  return rows.map(mapRow);
}

async function savePayloadField(requestId, field, value) {
  await run(
    "UPDATE simulation_pending_decisions SET payload_json = json_set(COALESCE(payload_json, '{}'), '$.' || ?, json(?)) WHERE id = ?;",
    [field, JSON.stringify(value), Number(requestId)]
  );
}

// Ocjena ispunjenja preporuke se cuva u njenom payload-u (provjera se radi jednom, REQ-SW-876).
const saveBudgetRequestCompliance = (requestId, compliance) => savePayloadField(requestId, 'compliance', compliance);

// Odluka AI vlade republike koliko prati preporuku (REQ-SW-1498).
const saveBudgetRequestUptake = (requestId, uptake) => savePayloadField(requestId, 'uptake', uptake);

export {
  findActiveBudgetRequest, findLatestMemberBudgetRequest, listConfederationBudgetRequests, listSimulationBudgetRequests,
  saveBudgetRequestCompliance, saveBudgetRequestUptake
};
