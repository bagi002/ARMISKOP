import { all, run } from '../../config/database.js';

// Izvjestaji opcija po potezu (REQ-SW-374, REQ-SW-376, REQ-SW-377); nosilac null = vrsilac duznosti.
const REPORTS_KEPT = 20;

function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function insertMandateReport({ simulationId, stateId, post, optionKey, turnNumber, holderId, plan }) {
  await run(
    `INSERT INTO simulation_mandate_reports
       (simulation_id, state_id, post, option_key, turn_number, holder_engineer_id, available, spent, actions_json, skipped_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, stateId, post, optionKey, turnNumber, holderId ?? null,
      Number(plan.available) || 0, Number(plan.spent) || 0, JSON.stringify(plan.actions ?? []), JSON.stringify(plan.skipped ?? [])
    ]
  );
  await run(
    `DELETE FROM simulation_mandate_reports WHERE state_id = ? AND option_key = ? AND post = ? AND id NOT IN (
       SELECT id FROM simulation_mandate_reports WHERE state_id = ? AND option_key = ? AND post = ? ORDER BY turn_number DESC, id DESC LIMIT ?
     );`,
    [stateId, optionKey, post, stateId, optionKey, post, REPORTS_KEPT]
  );
}

function mapReportRow(row) {
  const holderId = row.holder_engineer_id === null ? null : Number(row.holder_engineer_id);
  return {
    post: row.post,
    optionKey: row.option_key,
    turnNumber: Number(row.turn_number),
    ministerId: holderId,
    acting: holderId === null,
    available: Number(row.available),
    spent: Number(row.spent),
    actions: parseJson(row.actions_json, []),
    skipped: parseJson(row.skipped_json, [])
  };
}

async function listMandateReports(stateId, optionKey, limit = 6, post = null) {
  const rows = post
    ? await all(
      `SELECT * FROM simulation_mandate_reports WHERE state_id = ? AND option_key = ? AND post = ?
       ORDER BY turn_number DESC, id DESC LIMIT ?;`,
      [stateId, optionKey, post, limit]
    )
    : await all(
      `SELECT * FROM simulation_mandate_reports WHERE state_id = ? AND option_key = ?
       ORDER BY turn_number DESC, id DESC LIMIT ?;`,
      [stateId, optionKey, limit]
    );
  return rows.map(mapReportRow);
}

// Ulaganja ministra u zadatom potezu po fabrici: { cost, goals[] } (oznaka u detalju fabrike).
async function loadMinistryFactoryInvestments(simulationId, turnNumber) {
  const rows = await all(
    "SELECT actions_json FROM simulation_mandate_reports WHERE simulation_id = ? AND turn_number = ? AND option_key = 'industry.invest';",
    [simulationId, turnNumber]
  );
  const byFactory = new Map();
  rows.flatMap((row) => parseJson(row.actions_json, [])).forEach((action) => {
    if (action.type !== 'invest' || !action.factoryId) return;
    const entry = byFactory.get(action.factoryId) ?? { cost: 0, xp: 0, goals: [], turnNumber };
    entry.cost += Number(action.cost) || 0;
    entry.xp += Number(action.xp) || 0;
    if (!entry.goals.includes(action.goalLabel)) entry.goals.push(action.goalLabel);
    byFactory.set(action.factoryId, entry);
  });
  return byFactory;
}

export { insertMandateReport, listMandateReports, loadMinistryFactoryInvestments };
