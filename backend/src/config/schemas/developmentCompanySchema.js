// Razvojne kompanije (REQ-SW-1633): nije vezano za tabele proizvođača oružja (`simulation_companies`).
async function ensureColumn(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
}

async function ensureDevelopmentCompanySchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_development_companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      type_key TEXT NOT NULL,
      name TEXT NOT NULL,
      xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0),
      built_turn INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_development_companies_city ON simulation_development_companies(city_id);');
  // Potez od kog partija radi po limitu fabrike (REQ-SW-1636); upisuje se pri prvom obračunu po novim pravilima.
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_engineer_seat_transitions (
      simulation_id INTEGER PRIMARY KEY,
      start_turn INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await ensureColumn(run, all, 'simulation_cities', 'last_development_income', 'REAL NOT NULL DEFAULT 0');
  await ensureColumn(run, all, 'simulation_economy_turns', 'development_income', 'REAL NOT NULL DEFAULT 0');
}

export { ensureDevelopmentCompanySchema };
