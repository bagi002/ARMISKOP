// Ciljevi generala (REQ-SW-390): lista po prioritetu za svaku vojsku; set_by = 'gm' ili 'minister' (REQ-SW-407).
async function ensureGeneralSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_general_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      army_id INTEGER NOT NULL,
      priority INTEGER NOT NULL,
      kind TEXT NOT NULL,
      params_json TEXT NOT NULL DEFAULT '{}',
      created_turn INTEGER NOT NULL DEFAULT 0,
      set_by TEXT NOT NULL DEFAULT 'gm',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE
    );
  `);
  const columns = await all('PRAGMA table_info(simulation_general_goals);');
  if (!columns.some((column) => column.name === 'set_by')) {
    await run("ALTER TABLE simulation_general_goals ADD COLUMN set_by TEXT NOT NULL DEFAULT 'gm';");
  }
  await run('CREATE INDEX IF NOT EXISTS idx_general_goals_army ON simulation_general_goals(army_id, priority);');
  // Ciklus raspodjele ministra odbrane (REQ-SW-405): poslednja raspodjela i potpisi za rebalans.
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_defense_cycles (
      state_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      last_cycle_turn INTEGER NOT NULL DEFAULT 0,
      enemy_signature TEXT NOT NULL DEFAULT '',
      army_signature TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensureGeneralSchema };
