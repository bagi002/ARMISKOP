// Nacionalnost kao zaseban entitet i ujedinjenje drzava (REQ-SW-641..643). Sema samo dodaje: stare kolone
// *_state_id i stare tabele ostaju netaknute kao istorija ranijeg modela.
async function addColumn(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
}

async function ensureNationalityModelSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_nationalities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      catalog_key TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT,
      UNIQUE (simulation_id, catalog_key),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_city_population_nationalities (
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      nationality_id INTEGER NOT NULL,
      population INTEGER NOT NULL CHECK (population > 0),
      PRIMARY KEY (city_id, nationality_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_population_nationalities_simulation
    ON simulation_city_population_nationalities(simulation_id);`);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_city_birth_shares (
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      nationality_id INTEGER NOT NULL,
      percent REAL NOT NULL CHECK (percent > 0 AND percent <= 100.0001),
      PRIMARY KEY (city_id, nationality_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_birth_shares_simulation ON simulation_city_birth_shares(simulation_id);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_population_nationality_stats (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      nationality_id INTEGER NOT NULL,
      population INTEGER NOT NULL CHECK (population > 0),
      PRIMARY KEY (state_id, turn_number, nationality_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_population_nationality_stats_simulation
    ON simulation_population_nationality_stats(simulation_id, turn_number);`);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_unifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      host_state_id INTEGER NOT NULL,
      absorbed_state_id INTEGER NOT NULL,
      host_name TEXT NOT NULL,
      absorbed_name TEXT NOT NULL,
      absorbed_player_id INTEGER,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'withdrawn')),
      created_turn INTEGER NOT NULL,
      deadline_turn INTEGER NOT NULL,
      resolved_turn INTEGER,
      result_note TEXT,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_unifications_status ON simulation_unifications(simulation_id, status);');
  await addColumn(run, all, 'simulation_states', 'nationality_id', 'INTEGER');
  await addColumn(run, all, 'simulation_states', 'absorbed_into_state_id', 'INTEGER');
  await addColumn(run, all, 'simulation_engineers', 'nationality_id', 'INTEGER');
  await addColumn(run, all, 'simulation_uprisings', 'nationality_id', 'INTEGER');
}

export { ensureNationalityModelSchema };
