// Gerilske jedinice vlade u egzilu (REQ-SW-698) i okrsaji gerile bez rata (REQ-SW-699).
async function ensureGuerrillaSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_army_groups);');
  if (!columns.some((column) => column.name === 'is_guerrilla')) {
    await run('ALTER TABLE simulation_army_groups ADD COLUMN is_guerrilla INTEGER NOT NULL DEFAULT 0;');
  }
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_guerrilla_clashes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      map_cell INTEGER NOT NULL,
      exile_state_id INTEGER NOT NULL,
      host_state_id INTEGER NOT NULL,
      guerrilla_strength REAL NOT NULL,
      host_strength REAL NOT NULL,
      guerrilla_loss_ratio REAL NOT NULL,
      host_loss_ratio REAL NOT NULL,
      winner TEXT NOT NULL,
      guerrilla_group_ids TEXT NOT NULL DEFAULT '[]',
      host_group_ids TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_guerrilla_clashes_exile ON simulation_guerrilla_clashes(simulation_id, exile_state_id);');
}

export { ensureGuerrillaSchema };
