// Bitke susreta i vazduhoplovne baze (REQ-SW-353..358): porijeklo bitke, centar, referentna snaga strana,
// pravila po simulaciji i izgradjene vazduhoplovne baze.
async function addMissingColumns(run, all, table, columns) {
  const existing = new Set((await all(`PRAGMA table_info(${table});`)).map((column) => column.name));
  for (const [name, definition] of columns) {
    if (!existing.has(name)) await run(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition};`);
  }
}

async function ensureContactBattleSchema(run, all) {
  await addMissingColumns(run, all, 'simulation_battles', [
    ['origin', "TEXT NOT NULL DEFAULT 'wizard'"],
    ['map_center_cell', 'INTEGER'],
    ['ref_attacker_points', 'REAL NOT NULL DEFAULT 0'],
    ['ref_defender_points', 'REAL NOT NULL DEFAULT 0'],
    ['loser_role', 'TEXT']
  ]);
  await addMissingColumns(run, all, 'simulations', [['battle_rules', 'TEXT']]);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_air_bases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      map_cell INTEGER NOT NULL,
      name TEXT NOT NULL,
      built_turn_number INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, map_cell)
    );
  `);
}

export { ensureContactBattleSchema };
