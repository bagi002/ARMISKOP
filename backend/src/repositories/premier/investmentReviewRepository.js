import { all, run } from '../../config/database.js';

// Godišnji pregled ulaganja po državi (REQ-SW-1666): jedan red po državi i godini partije.
const YEARS_KEPT = 30;

const mapRow = (row) => ({
  year: Number(row.year),
  turnNumber: Number(row.turn_number),
  value: Number(row.value),
  goodAmount: Number(row.good_amount),
  developmentMoney: Number(row.development_money),
  warning: row.warning_json ? JSON.parse(row.warning_json) : null,
  isNew: Number(row.is_new) === 1
});

// Od najstarije godine do najnovije.
async function listInvestmentReviews(stateId, limit = 6) {
  const rows = await all('SELECT * FROM simulation_investment_reviews WHERE state_id = ? ORDER BY year DESC LIMIT ?;', [stateId, limit]);
  return rows.map(mapRow).reverse();
}

async function listReviewedStateIds(simulationId, year) {
  const rows = await all('SELECT state_id FROM simulation_investment_reviews WHERE simulation_id = ? AND year = ?;', [simulationId, year]);
  return new Set(rows.map((row) => Number(row.state_id)));
}

async function insertInvestmentReview({ simulationId, stateId, year, turnNumber, value, goodAmount, developmentMoney, warning, isNew }) {
  await run(
    `INSERT OR IGNORE INTO simulation_investment_reviews (simulation_id, state_id, year, turn_number, value, good_amount,
       development_money, warning_json, is_new) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, year, turnNumber, value, goodAmount, developmentMoney, warning ? JSON.stringify(warning) : null, isNew ? 1 : 0]
  );
  await run('DELETE FROM simulation_investment_reviews WHERE state_id = ? AND year <= ?;', [stateId, year - YEARS_KEPT]);
}

export { insertInvestmentReview, listInvestmentReviews, listReviewedStateIds };
