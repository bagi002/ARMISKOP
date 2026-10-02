import { all, run } from '../config/database.js';
import { buildCompanySnapshots, buildMarketSnapshots } from '../models/industrySnapshotModel.js';
import { loadIndustryContext } from '../services/companies/companyContextService.js';

// Statistika marketa i kompanija (REQ-SW-182): snimak stanja na kraju poteza + citanje istorije tokova.
async function countCompanies(simulationId) {
  const [row] = await all('SELECT COUNT(*) AS count FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  return Number(row?.count ?? 0);
}

// turn: { turnNumber, year, month } poteza koji se upravo zavrsava; poziva se u transakciji sledeceg poteza.
async function recordIndustryTurnSnapshot(simulationId, turn) {
  if (!turn || (await countCompanies(simulationId)) === 0) return;
  const context = await loadIndustryContext(simulationId);
  const head = [simulationId, turn.turnNumber, turn.year, turn.month];
  for (const entry of buildCompanySnapshots(context)) {
    await run(
      `INSERT OR REPLACE INTO simulation_company_turn_stats
        (simulation_id, turn_number, year, month, company_id, cash, credit_drawn, stock_units, stock_value, backlog_units,
         capacity_units, product_count, open_contracts, on_time_rate, goal_score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [...head, entry.companyId, entry.cash, entry.creditDrawn, entry.stockUnits, entry.stockValue, entry.backlogUnits,
        entry.capacityUnits, entry.productCount, entry.openContracts, entry.onTimeRate, entry.goalScore]
    );
  }
  for (const entry of buildMarketSnapshots(context)) {
    await run(
      `INSERT OR REPLACE INTO simulation_market_turn_stats
        (simulation_id, turn_number, year, month, category, offer_count, company_count, avg_price, min_price,
         avg_value_for_money, stock_units, capacity_units, backlog_units)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [...head, entry.category, entry.offerCount, entry.companyCount, entry.avgPrice, entry.minPrice,
        entry.avgValueForMoney, entry.stockUnits, entry.capacityUnits, entry.backlogUnits]
    );
  }
}

async function listIndustryCompanies(simulationId) {
  return all('SELECT id, name, status, seeded_turn FROM simulation_companies WHERE simulation_id = ? ORDER BY id;', [simulationId]);
}

// Zavrseni potezi sa datumom: snimak drzava postoji za svaki zavrsen potez.
async function listCompletedTurns(simulationId, beforeTurn) {
  return all(
    `SELECT turn_number, year, month FROM simulation_state_turn_stats WHERE simulation_id = ? AND turn_number < ?
     UNION SELECT turn_number, year, month FROM simulation_company_turn_stats WHERE simulation_id = ? AND turn_number < ?
     ORDER BY turn_number;`,
    [simulationId, beforeTurn, simulationId, beforeTurn]
  );
}

async function listCompanyTurnStats(simulationId, beforeTurn) {
  return all('SELECT * FROM simulation_company_turn_stats WHERE simulation_id = ? AND turn_number < ?;', [simulationId, beforeTurn]);
}

async function listMarketTurnStats(simulationId, beforeTurn) {
  return all('SELECT * FROM simulation_market_turn_stats WHERE simulation_id = ? AND turn_number < ?;', [simulationId, beforeTurn]);
}

async function listEventTotals(simulationId, beforeTurn) {
  return all(
    `SELECT turn, company_id, category, event_type, SUM(quantity) AS quantity, SUM(value) AS value
     FROM simulation_company_events WHERE simulation_id = ? AND turn < ? AND event_type IN ('order', 'delivery', 'cancel')
     GROUP BY turn, company_id, category, event_type;`,
    [simulationId, beforeTurn]
  );
}

async function listLedgerTotals(simulationId, beforeTurn) {
  return all(
    `SELECT turn, company_id, entry_type, SUM(amount) AS total FROM simulation_company_ledger
     WHERE simulation_id = ? AND turn < ? GROUP BY turn, company_id, entry_type;`,
    [simulationId, beforeTurn]
  );
}

export {
  listCompanyTurnStats,
  listCompletedTurns,
  listEventTotals,
  listIndustryCompanies,
  listLedgerTotals,
  listMarketTurnStats,
  recordIndustryTurnSnapshot
};
