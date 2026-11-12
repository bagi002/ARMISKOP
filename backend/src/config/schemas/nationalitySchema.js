// Nacionalni sastav gradova (REQ-SW-209), svetska selidba (REQ-SW-210) i ustanci (REQ-SW-220). Sastav postojecih gradova
// se popunjava pri prvoj sinhronizaciji gradova (syncSimulationCities), ne ovde.
async function addColumnIfMissing(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

async function ensureNationalitySchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_city_nationalities (
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      nationality_state_id INTEGER NOT NULL,
      population INTEGER NOT NULL CHECK (population > 0),
      PRIMARY KEY (city_id, nationality_state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_city_nationalities_simulation ON simulation_city_nationalities(simulation_id);');
  await addColumnIfMissing(run, all, 'simulation_cities', 'last_world_migration', 'INTEGER NOT NULL DEFAULT 0');
  await addColumnIfMissing(run, all, 'simulation_economy_turns', 'world_migrants', 'INTEGER NOT NULL DEFAULT 0');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_uprisings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      target_state_id INTEGER NOT NULL,
      nationality_state_id INTEGER NOT NULL,
      war_id INTEGER,
      turn_number INTEGER NOT NULL,
      city_ids TEXT NOT NULL,
      cell_count INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_uprisings_state ON simulation_uprisings(simulation_id, state_id);');
}

export { ensureNationalitySchema };
