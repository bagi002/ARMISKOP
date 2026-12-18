import { all, run } from '../../config/database.js';

// Budzetski ciklusi vlade (REQ-SW-412): svaki ciklus (primijenjen ili samo predlog) sa potpisom stanja.
const CYCLES_KEPT = 20;

function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function mapCycleRow(row) {
  return {
    id: Number(row.id),
    stateId: Number(row.state_id),
    turnNumber: Number(row.turn_number),
    trigger: row.trigger_text,
    regular: Number(row.is_regular) === 1,
    applied: Number(row.applied) === 1,
    profile: row.profile,
    forecast: parseJson(row.forecast_json, {}),
    proposals: parseJson(row.proposals_json, []),
    decision: parseJson(row.decision_json, {}),
    signature: parseJson(row.signature_json, {})
  };
}

async function insertBudgetCycle({ simulationId, stateId, turnNumber, trigger, regular, applied, profile, forecast, proposals, decision, signature }) {
  await run(
    `INSERT INTO simulation_budget_cycles (simulation_id, state_id, turn_number, trigger_text, is_regular, applied, profile,
       forecast_json, proposals_json, decision_json, signature_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, turnNumber, trigger, regular ? 1 : 0, applied ? 1 : 0, profile,
      JSON.stringify(forecast ?? {}), JSON.stringify(proposals ?? []), JSON.stringify(decision ?? {}), JSON.stringify(signature ?? {})]
  );
  await run(
    `DELETE FROM simulation_budget_cycles WHERE state_id = ? AND id NOT IN (
       SELECT id FROM simulation_budget_cycles WHERE state_id = ? ORDER BY id DESC LIMIT ?)
       AND id IS NOT (SELECT id FROM simulation_budget_cycles WHERE state_id = ? AND applied = 1 ORDER BY id DESC LIMIT 1);`,
    [stateId, stateId, CYCLES_KEPT, stateId]
  );
}

async function listBudgetCycles(stateId, limit = 5) {
  const rows = await all('SELECT * FROM simulation_budget_cycles WHERE state_id = ? ORDER BY id DESC LIMIT ?;', [stateId, limit]);
  return rows.map(mapCycleRow);
}

// Predlog bez primjene ne mijenja udjele niti zamjenjuje prethodnu primijenjenu odluku.
async function loadLastAppliedBudgetCycle(stateId) {
  const [row] = await all('SELECT * FROM simulation_budget_cycles WHERE state_id = ? AND applied = 1 ORDER BY id DESC LIMIT 1;', [stateId]);
  return row ? mapCycleRow(row) : null;
}

// { lastRegularTurn, lastCycleTurn, signature } za odluku o sledecem ciklusu; null bez ijednog ciklusa.
async function loadBudgetCycleState(stateId) {
  const [latest] = await listBudgetCycles(stateId, 1);
  if (!latest) return null;
  const [regular] = await all(
    'SELECT turn_number FROM simulation_budget_cycles WHERE state_id = ? AND is_regular = 1 ORDER BY id DESC LIMIT 1;',
    [stateId]
  );
  return { lastRegularTurn: regular ? Number(regular.turn_number) : null, lastCycleTurn: latest.turnNumber, signature: latest.signature };
}

async function hasAppliedBudgetCycle(stateId, turnNumber) {
  const [row] = await all('SELECT 1 FROM simulation_budget_cycles WHERE state_id = ? AND turn_number = ? AND applied = 1 LIMIT 1;', [stateId, turnNumber]);
  return Boolean(row);
}

export { hasAppliedBudgetCycle, insertBudgetCycle, listBudgetCycles, loadBudgetCycleState, loadLastAppliedBudgetCycle };
