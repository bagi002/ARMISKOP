// Tabele agenta (REQ-SW-168..170): parametri, procene, odluke, eksperimenti, dogadjaji trzista, najave, ocene kupaca.
const COMPANY_AGENT_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_company_parameters (
    company_id INTEGER NOT NULL,
    param_key TEXT NOT NULL,
    value REAL NOT NULL,
    initial_value REAL NOT NULL,
    min_value REAL NOT NULL,
    max_value REAL NOT NULL,
    source TEXT NOT NULL DEFAULT 'initial',
    reason TEXT NOT NULL DEFAULT '',
    cooldown_until INTEGER,
    version INTEGER NOT NULL DEFAULT 1,
    updated_turn INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (company_id, param_key),
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_parameter_changes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    param_key TEXT NOT NULL,
    old_value REAL,
    new_value REAL,
    old_min REAL,
    old_max REAL,
    new_min REAL,
    new_max REAL,
    source TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    turn INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_estimates (
    company_id INTEGER NOT NULL,
    estimate_key TEXT NOT NULL,
    value_json TEXT NOT NULL,
    updated_turn INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (company_id, estimate_key),
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_decisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    turn INTEGER NOT NULL,
    source TEXT NOT NULL,
    action_type TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    rejection_reason TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_experiments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    param_key TEXT NOT NULL,
    old_value REAL NOT NULL,
    new_value REAL NOT NULL,
    hypothesis TEXT NOT NULL DEFAULT '',
    baseline REAL NOT NULL DEFAULT 0,
    baseline_score REAL NOT NULL DEFAULT 0,
    start_turn INTEGER NOT NULL,
    end_turn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    result REAL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER,
    state_id INTEGER,
    category TEXT NOT NULL,
    event_type TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    unit_price REAL NOT NULL DEFAULT 0,
    value REAL NOT NULL DEFAULT 0,
    contract_id INTEGER,
    turn INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    kind TEXT NOT NULL,
    position TEXT NOT NULL DEFAULT 'standard',
    expected_turn INTEGER NOT NULL,
    created_turn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'announced',
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_company_buyer_ratings (
    company_id INTEGER NOT NULL,
    state_id INTEGER NOT NULL,
    alpha REAL NOT NULL,
    beta REAL NOT NULL,
    updated_turn INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (company_id, state_id),
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  'CREATE INDEX IF NOT EXISTS idx_company_events_sim_turn ON simulation_company_events(simulation_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_company_decisions_company ON simulation_company_decisions(company_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_company_decisions_sim_turn ON simulation_company_decisions(simulation_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_company_parameter_changes_company ON simulation_company_parameter_changes(company_id, id DESC);',
  'CREATE INDEX IF NOT EXISTS idx_company_experiments_company ON simulation_company_experiments(company_id, id DESC);',
  'CREATE INDEX IF NOT EXISTS idx_company_announcements_sim_status ON simulation_company_announcements(simulation_id, status);'
];

async function ensureCompanyAgentSchema(run) {
  for (const statement of COMPANY_AGENT_TABLES) {
    await run(statement);
  }
}

export { ensureCompanyAgentSchema };
