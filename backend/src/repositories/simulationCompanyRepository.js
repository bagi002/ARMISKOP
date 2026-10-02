import { all, run } from '../config/database.js';

// Kompanije simulacije (REQ-SW-156) i ledger svakog priliva/odliva (REQ-SW-159).
function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
}

function normalizeCompanyRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    code: row.profile_code,
    name: row.name,
    style: row.naming_style,
    missionCode: row.mission_code,
    missionTitle: row.mission_title,
    goals: parseJson(row.goal_weights, {}),
    status: row.status,
    cash: Number(row.cash),
    creditDrawn: Number(row.credit_drawn),
    dueDebt: Number(row.due_debt),
    lastCategoryEntryTurn: row.last_category_entry_turn === null ? null : Number(row.last_category_entry_turn),
    seededTurn: Number(row.seeded_turn),
    version: Number(row.version)
  };
}

async function listCompanies(simulationId) {
  const rows = await all('SELECT * FROM simulation_companies WHERE simulation_id = ? ORDER BY profile_code ASC;', [simulationId]);
  return rows.map(normalizeCompanyRow);
}

async function findCompany(simulationId, companyId) {
  const [row] = await all('SELECT * FROM simulation_companies WHERE simulation_id = ? AND id = ?;', [simulationId, companyId]);
  return row ? normalizeCompanyRow(row) : null;
}

// mission_text je zastarela kolona (tekst misije ne utice na pravila); upisuje se prazan niz radi NOT NULL.
async function insertCompany(simulationId, profile, { goals, cash, turn }) {
  const result = await run(
    `INSERT INTO simulation_companies (simulation_id, profile_code, name, naming_style, mission_code, mission_title,
       mission_text, goal_weights, cash, seeded_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, profile.code, profile.name, profile.style, profile.missionCode, profile.missionTitle,
      '', JSON.stringify(goals), 0, turn]
  );
  const companyId = Number(result.lastID);
  await recordLedger({ simulationId, companyId, turn, entryType: 'initial_capital', amount: cash, note: 'Pocetni kapital' });
  return companyId;
}

const COMPANY_FIELDS = {
  name: 'name', style: 'naming_style', status: 'status',
  creditDrawn: 'credit_drawn', dueDebt: 'due_debt', lastCategoryEntryTurn: 'last_category_entry_turn'
};

async function updateCompany(companyId, fields) {
  const entries = Object.entries(fields).filter(([key]) => COMPANY_FIELDS[key] || key === 'goals');
  if (entries.length === 0) return;
  const assignments = entries.map(([key]) => `${key === 'goals' ? 'goal_weights' : COMPANY_FIELDS[key]} = ?`);
  const values = entries.map(([key, value]) => (key === 'goals' ? JSON.stringify(value) : value));
  await run(`UPDATE simulation_companies SET ${assignments.join(', ')}, version = version + 1 WHERE id = ?;`, [...values, companyId]);
}

// Svaka promena novca ide kroz ledger; racun kompanije se menja tacno za upisani iznos.
async function recordLedger({ simulationId, companyId, turn, entryType, amount, referenceType = null, referenceId = null, note = '' }) {
  const value = Number(amount);
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return;
  await run(
    `INSERT INTO simulation_company_ledger (simulation_id, company_id, turn, entry_type, amount, reference_type, reference_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, turn, entryType, value, referenceType, referenceId, note]
  );
  await run('UPDATE simulation_companies SET cash = cash + ? WHERE id = ?;', [value, companyId]);
}

async function listLedger(companyId, { fromTurn = 0, limit = 200 } = {}) {
  const rows = await all(
    `SELECT id, turn, entry_type, amount, reference_type, reference_id, note FROM simulation_company_ledger
     WHERE company_id = ? AND turn >= ? ORDER BY id DESC LIMIT ?;`,
    [companyId, fromTurn, limit]
  );
  return rows.map((row) => ({
    id: Number(row.id), turn: Number(row.turn), entryType: row.entry_type, amount: Number(row.amount),
    referenceType: row.reference_type, referenceId: row.reference_id === null ? null : Number(row.reference_id), note: row.note
  }));
}

// Zbir po vrsti knjizenja i potezu za racunanje KPI i toka novca.
async function sumLedgerByTurn(companyId, fromTurn, toTurn) {
  const rows = await all(
    `SELECT turn, entry_type, SUM(amount) AS total FROM simulation_company_ledger
     WHERE company_id = ? AND turn >= ? AND turn <= ? GROUP BY turn, entry_type;`,
    [companyId, fromTurn, toTurn]
  );
  return rows.map((row) => ({ turn: Number(row.turn), entryType: row.entry_type, total: Number(row.total) }));
}

export { findCompany, insertCompany, listCompanies, listLedger, recordLedger, sumLedgerByTurn, updateCompany };
