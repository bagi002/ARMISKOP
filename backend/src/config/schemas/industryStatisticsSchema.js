// Snimci industrije po potezu za statistiku marketa i kompanija (REQ-SW-182); tokovi (porudzbine, isporuke, knjizenja)
// citaju se iz postojecih tabela, a ovde se cuva samo stanje na kraju poteza.
const INDUSTRY_STATISTICS_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_company_turn_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    turn_number INTEGER NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    cash REAL NOT NULL DEFAULT 0,
    credit_drawn REAL NOT NULL DEFAULT 0,
    stock_units INTEGER NOT NULL DEFAULT 0,
    stock_value REAL NOT NULL DEFAULT 0,
    backlog_units INTEGER NOT NULL DEFAULT 0,
    capacity_units REAL NOT NULL DEFAULT 0,
    product_count INTEGER NOT NULL DEFAULT 0,
    open_contracts INTEGER NOT NULL DEFAULT 0,
    on_time_rate REAL NOT NULL DEFAULT 1,
    goal_score REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE,
    UNIQUE (simulation_id, company_id, turn_number)
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_market_turn_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    turn_number INTEGER NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    offer_count INTEGER NOT NULL DEFAULT 0,
    company_count INTEGER NOT NULL DEFAULT 0,
    avg_price REAL,
    min_price REAL,
    avg_value_for_money REAL,
    stock_units INTEGER NOT NULL DEFAULT 0,
    capacity_units REAL NOT NULL DEFAULT 0,
    backlog_units INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
    UNIQUE (simulation_id, category, turn_number)
  );`
];

async function ensureIndustryStatisticsSchema(run) {
  for (const statement of INDUSTRY_STATISTICS_TABLES) {
    await run(statement);
  }
}

export { ensureIndustryStatisticsSchema };
