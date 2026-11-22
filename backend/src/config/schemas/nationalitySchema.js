// Svetska selidba (REQ-SW-210) i ustanci (REQ-SW-220). Katalog, sastav i sheme rodjenih: nationalityModelSchema.js.
async function addColumnIfMissing(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

async function ensureNationalitySchema(run, all) {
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
