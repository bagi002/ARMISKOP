// Tabele AI kompanija (REQ-SW-156..160): kompanije, kompetencije, proizvodi, linije, zalihe, nalozi, projekti, ledger.
const COMPANY_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_market_policy (
    simulation_id INTEGER PRIMARY KEY,
    industry_factor REAL NOT NULL DEFAULT 0.3,
    market_limit REAL NOT NULL DEFAULT 0.1,
    contract_limit REAL NOT NULL DEFAULT 0.1,
    total_floor REAL NOT NULL DEFAULT -0.15,
    total_ceiling REAL NOT NULL DEFAULT 0.15,
    step_limit REAL NOT NULL DEFAULT 0.02,
    penalty_rate REAL NOT NULL DEFAULT 0.01,
    penalty_cap REAL NOT NULL DEFAULT 0.05,
    credit_enabled INTEGER NOT NULL DEFAULT 1,
    learning_enabled INTEGER NOT NULL DEFAULT 1,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    profile_code TEXT NOT NULL,
    name TEXT NOT NULL,
    naming_style TEXT NOT NULL,
    mission_code TEXT NOT NULL,
    mission_title TEXT NOT NULL,
    mission_text TEXT NOT NULL,
    goal_weights TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'healthy',
    cash REAL NOT NULL DEFAULT 0,
    credit_drawn REAL NOT NULL DEFAULT 0,
    due_debt REAL NOT NULL DEFAULT 0,
    last_category_entry_turn INTEGER,
    seeded_turn INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (simulation_id, profile_code),
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_competencies (
    company_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    tech_level REAL NOT NULL DEFAULT 0,
    peak_level REAL NOT NULL DEFAULT 0,
    last_active_turn INTEGER NOT NULL DEFAULT 0,
    gains_json TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (company_id, category),
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    family TEXT NOT NULL,
    version_index INTEGER NOT NULL DEFAULT 0,
    variant TEXT NOT NULL DEFAULT 'base',
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    attack REAL NOT NULL CHECK (attack > 0),
    defense REAL NOT NULL CHECK (defense > 0),
    health REAL NOT NULL CHECK (health > 0),
    level REAL NOT NULL DEFAULT 0,
    position TEXT NOT NULL DEFAULT 'standard',
    mix TEXT NOT NULL DEFAULT 'balanced',
    phase TEXT NOT NULL DEFAULT 'trial',
    production_status TEXT NOT NULL DEFAULT 'trial',
    sales_status TEXT NOT NULL DEFAULT 'regular',
    market_adjustment REAL NOT NULL DEFAULT 0,
    target_adjustment REAL NOT NULL DEFAULT 0,
    adjustment_reason TEXT NOT NULL DEFAULT '',
    forecast REAL NOT NULL DEFAULT 0,
    forecast_trend INTEGER NOT NULL DEFAULT 0,
    annual_plan INTEGER NOT NULL DEFAULT 0,
    cumulative_units INTEGER NOT NULL DEFAULT 0,
    trial_units INTEGER NOT NULL DEFAULT 0,
    trial_sold INTEGER NOT NULL DEFAULT 0,
    turns_available_no_sale INTEGER NOT NULL DEFAULT 0,
    sold_out_turns INTEGER NOT NULL DEFAULT 0,
    launch_strategy TEXT NOT NULL DEFAULT 'neutral',
    launched_turn INTEGER NOT NULL DEFAULT 0,
    withdrawn_turn INTEGER,
    predecessor_id INTEGER,
    is_manual INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    capacity_points REAL NOT NULL CHECK (capacity_points > 0),
    state TEXT NOT NULL DEFAULT 'active',
    investment_value REAL NOT NULL DEFAULT 0,
    ready_turn INTEGER,
    current_product_id INTEGER,
    idle_turns INTEGER NOT NULL DEFAULT 0,
    created_turn INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity_free INTEGER NOT NULL DEFAULT 0 CHECK (quantity_free >= 0),
    quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
    unit_cost REAL NOT NULL DEFAULT 0,
    produced_year INTEGER NOT NULL,
    produced_month INTEGER NOT NULL,
    produced_turn INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'production',
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES simulation_company_products(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    contract_batch_id INTEGER,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    completed INTEGER NOT NULL DEFAULT 0,
    carried_work REAL NOT NULL DEFAULT 0,
    unit_cost REAL NOT NULL DEFAULT 0,
    due_turn INTEGER,
    status TEXT NOT NULL DEFAULT 'open',
    created_turn INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    project_type TEXT NOT NULL,
    category TEXT NOT NULL,
    base_product_id INTEGER,
    line_points REAL NOT NULL DEFAULT 0,
    cost REAL NOT NULL DEFAULT 0,
    start_turn INTEGER NOT NULL,
    ready_turn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    result_product_id INTEGER,
    result_line_id INTEGER,
    details_json TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    turn INTEGER NOT NULL,
    entry_type TEXT NOT NULL,
    amount REAL NOT NULL,
    reference_type TEXT,
    reference_id INTEGER,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_product_names (
    simulation_id INTEGER NOT NULL,
    family TEXT NOT NULL,
    category TEXT NOT NULL,
    company_id INTEGER NOT NULL,
    style TEXT NOT NULL,
    created_turn INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (simulation_id, family),
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  'CREATE INDEX IF NOT EXISTS idx_company_products_company ON simulation_company_products(company_id);',
  'CREATE INDEX IF NOT EXISTS idx_company_inventory_product ON simulation_company_inventory(product_id);',
  'CREATE INDEX IF NOT EXISTS idx_company_orders_company ON simulation_company_orders(company_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_company_ledger_company ON simulation_company_ledger(company_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_company_ledger_sim_turn ON simulation_company_ledger(simulation_id, turn);'
];

async function ensureCompanyCoreSchema(run, all) {
  for (const statement of COMPANY_TABLES) {
    await run(statement);
  }
  // Starije baze nemaju prekidac ucenja agenata; dodaje se kolona (stare kolone ostaju neiskoriscene).
  const policyColumns = await all('PRAGMA table_info(simulation_market_policy);');
  if (!policyColumns.some((column) => column.name === 'learning_enabled')) {
    await run('ALTER TABLE simulation_market_policy ADD COLUMN learning_enabled INTEGER NOT NULL DEFAULT 1;');
  }
  const productColumns = await all('PRAGMA table_info(simulation_company_products);');
  if (!productColumns.some((column) => column.name === 'withdrawn_turn')) {
    await run('ALTER TABLE simulation_company_products ADD COLUMN withdrawn_turn INTEGER;');
  }
  // Proizvodi povuceni pre evidencije dobijaju oznaku -9999 ("pre evidencije"); obracun poteza uvek upisuje stvarni potez.
  await run(`UPDATE simulation_company_products SET withdrawn_turn = -9999
    WHERE withdrawn_turn IS NULL AND (phase = 'archived' OR sales_status IN ('withdrawn', 'unavailable'));`);
}

export { ensureCompanyCoreSchema };
