import { all, run } from '../config/database.js';
import { INDUSTRY_FACTOR_DEFAULT } from '../companies/companyConstants.js';

// Trzisni dogadjaji, javni registar, najave, ocene kupaca, nazivi i globalna politika (REQ-SW-168, REQ-SW-175).
async function insertEvent({ simulationId, companyId, productId = null, stateId = null, category, eventType, quantity = 0, unitPrice = 0, value = 0, contractId = null, turn }) {
  await run(
    `INSERT INTO simulation_company_events (simulation_id, company_id, product_id, state_id, category, event_type, quantity, unit_price, value, contract_id, turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, productId, stateId, category, eventType, quantity, unitPrice, value, contractId, turn]
  );
}

async function listEvents(simulationId, { fromTurn = 0, types = null, companyId = null } = {}) {
  const conditions = ['e.simulation_id = ?', 'e.turn >= ?'];
  const params = [simulationId, fromTurn];
  if (types) { conditions.push(`e.event_type IN (${types.map(() => '?').join(',')})`); params.push(...types); }
  if (companyId) { conditions.push('e.company_id = ?'); params.push(companyId); }
  const rows = await all(
    `SELECT e.*, st.name AS state_name, p.name AS product_name, c.name AS company_name
     FROM simulation_company_events e
     LEFT JOIN simulation_states st ON st.id = e.state_id
     LEFT JOIN simulation_company_products p ON p.id = e.product_id
     LEFT JOIN simulation_companies c ON c.id = e.company_id
     WHERE ${conditions.join(' AND ')} ORDER BY e.turn DESC, e.id DESC;`,
    params
  );
  return rows.map((row) => ({
    id: Number(row.id), companyId: Number(row.company_id), companyName: row.company_name, productId: row.product_id === null ? null : Number(row.product_id),
    productName: row.product_name, stateId: row.state_id === null ? null : Number(row.state_id), stateName: row.state_name, category: row.category,
    eventType: row.event_type, quantity: Number(row.quantity), unitPrice: Number(row.unit_price), value: Number(row.value),
    contractId: row.contract_id === null ? null : Number(row.contract_id), turn: Number(row.turn)
  }));
}

async function insertAnnouncement({ simulationId, companyId, category, kind, position = 'standard', expectedTurn, createdTurn }) {
  await run(
    `INSERT INTO simulation_company_announcements (simulation_id, company_id, category, kind, position, expected_turn, created_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, companyId, category, kind, position, expectedTurn, createdTurn]
  );
}

async function listAnnouncements(simulationId, limit = 40) {
  const rows = await all(
    `SELECT a.*, c.name AS company_name FROM simulation_company_announcements a
     INNER JOIN simulation_companies c ON c.id = a.company_id WHERE a.simulation_id = ? ORDER BY a.id DESC LIMIT ?;`,
    [simulationId, limit]
  );
  return rows.map((row) => ({
    id: Number(row.id), companyId: Number(row.company_id), companyName: row.company_name, category: row.category, kind: row.kind,
    position: row.position, expectedTurn: Number(row.expected_turn), createdTurn: Number(row.created_turn), status: row.status
  }));
}

async function closeAnnouncements(companyId, category, kind) {
  await run("UPDATE simulation_company_announcements SET status = 'delivered' WHERE company_id = ? AND category = ? AND kind = ? AND status = 'announced';", [companyId, category, kind]);
}

async function getBuyerRating(companyId, stateId) {
  const [row] = await all('SELECT alpha, beta FROM simulation_company_buyer_ratings WHERE company_id = ? AND state_id = ?;', [companyId, stateId]);
  return row ? { alpha: Number(row.alpha), beta: Number(row.beta) } : null;
}

async function listBuyerRatings(companyId) {
  const rows = await all('SELECT state_id, alpha, beta FROM simulation_company_buyer_ratings WHERE company_id = ?;', [companyId]);
  return rows.map((row) => ({ stateId: Number(row.state_id), alpha: Number(row.alpha), beta: Number(row.beta) }));
}

async function saveBuyerRating(companyId, stateId, rating, turn) {
  await run(
    `INSERT INTO simulation_company_buyer_ratings (company_id, state_id, alpha, beta, updated_turn) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(company_id, state_id) DO UPDATE SET alpha = excluded.alpha, beta = excluded.beta, updated_turn = excluded.updated_turn;`,
    [companyId, stateId, rating.alpha, rating.beta, turn]
  );
}

async function listUsedFamilies(simulationId) {
  const rows = await all('SELECT family, company_id, category FROM simulation_product_names WHERE simulation_id = ?;', [simulationId]);
  return rows.map((row) => ({ family: row.family, companyId: Number(row.company_id), category: row.category }));
}

// Porodica pripada jednoj firmi u simulaciji; dupla rezervacija pada na primarnom kljucu.
async function reserveFamily({ simulationId, family, category, companyId, style, turn }) {
  await run('INSERT INTO simulation_product_names (simulation_id, family, category, company_id, style, created_turn) VALUES (?, ?, ?, ?, ?, ?);',
    [simulationId, family, category, companyId, style, turn]);
}

function normalizePolicyRow(row) {
  return {
    industryFactor: Number(row.industry_factor), marketLimit: Number(row.market_limit), contractLimit: Number(row.contract_limit),
    totalFloor: Number(row.total_floor), totalCeiling: Number(row.total_ceiling), stepLimit: Number(row.step_limit),
    penaltyRate: Number(row.penalty_rate), penaltyCap: Number(row.penalty_cap), creditEnabled: Number(row.credit_enabled) === 1,
    learningEnabled: Number(row.learning_enabled ?? 1) === 1, version: Number(row.version)
  };
}

async function getMarketPolicy(simulationId) {
  await run('INSERT OR IGNORE INTO simulation_market_policy (simulation_id, industry_factor) VALUES (?, ?);', [simulationId, INDUSTRY_FACTOR_DEFAULT]);
  const [row] = await all('SELECT * FROM simulation_market_policy WHERE simulation_id = ?;', [simulationId]);
  return normalizePolicyRow(row);
}

async function updateMarketPolicy(simulationId, policy) {
  await run(
    `UPDATE simulation_market_policy SET industry_factor = ?, market_limit = ?, contract_limit = ?, total_floor = ?, total_ceiling = ?,
       step_limit = ?, penalty_rate = ?, penalty_cap = ?, credit_enabled = ?, learning_enabled = ?, version = version + 1,
       updated_at = CURRENT_TIMESTAMP WHERE simulation_id = ?;`,
    [policy.industryFactor, policy.marketLimit, policy.contractLimit, policy.totalFloor, policy.totalCeiling, policy.stepLimit,
      policy.penaltyRate, policy.penaltyCap, policy.creditEnabled ? 1 : 0, policy.learningEnabled ? 1 : 0, simulationId]
  );
  return getMarketPolicy(simulationId);
}

export {
  closeAnnouncements,
  getBuyerRating,
  getMarketPolicy,
  insertAnnouncement,
  insertEvent,
  listAnnouncements,
  listBuyerRatings,
  listEvents,
  listUsedFamilies,
  reserveFamily,
  saveBuyerRating,
  updateMarketPolicy
};
