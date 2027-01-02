// Premijer (REQ-SW-411, REQ-SW-412, REQ-SW-474): profil drzave, plan rata u pripremi i budzetski ciklusi vlade.
const STATE_COLUMNS = Object.freeze([
  ['strategy_profile', "TEXT NOT NULL DEFAULT 'balanced'"],
  ['strategy_profile_gm', "TEXT NOT NULL DEFAULT 'balanced'"],
  ['strategy_calm_since', 'INTEGER'],
  ['budget_override_until', 'INTEGER'],
  ['war_plan_target_id', 'INTEGER'],
  ['war_plan_ready_turn', 'INTEGER']
]);

async function ensurePremierSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_states);');
  for (const [name, definition] of STATE_COLUMNS) {
    if (!columns.some((column) => column.name === name)) await run(`ALTER TABLE simulation_states ADD COLUMN ${name} ${definition};`);
  }
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_budget_cycles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      trigger_text TEXT NOT NULL,
      is_regular INTEGER NOT NULL DEFAULT 0,
      applied INTEGER NOT NULL DEFAULT 0,
      profile TEXT NOT NULL DEFAULT 'balanced',
      forecast_json TEXT NOT NULL DEFAULT '{}',
      proposals_json TEXT NOT NULL DEFAULT '[]',
      decision_json TEXT NOT NULL DEFAULT '{}',
      signature_json TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_budget_cycles_state ON simulation_budget_cycles(state_id, turn_number);');
  // Obećano i ostvareno po ministru (REQ-SW-1527).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_offer_outcomes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      budget_key TEXT NOT NULL,
      engineer_id INTEGER NOT NULL DEFAULT 0,
      turn_number INTEGER NOT NULL,
      promised REAL NOT NULL,
      achieved REAL NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_offer_outcomes_state ON simulation_offer_outcomes(state_id, budget_key);');
  // Godišnji pregled ulaganja po državi (REQ-SW-1666).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_investment_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      year INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      value REAL NOT NULL,
      good_amount REAL NOT NULL,
      development_money REAL NOT NULL,
      warning_json TEXT,
      is_new INTEGER NOT NULL DEFAULT 0,
      UNIQUE (state_id, year),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensurePremierSchema };
