// Istorijska imena drzava (REQ-SW-709): raspored iz scenarija i istorija promjena (za hroniku).
async function ensureStateNameScheduleSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_name_schedules (
      state_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      base_name TEXT NOT NULL,
      base_army_names TEXT NOT NULL DEFAULT '[]',
      start_confederation_id INTEGER,
      schedule_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_name_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      old_name TEXT NOT NULL,
      new_name TEXT NOT NULL,
      old_army_name TEXT,
      new_army_name TEXT,
      note TEXT,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_state_name_changes_sim ON simulation_state_name_changes(simulation_id, turn_number);');
}

export { ensureStateNameScheduleSchema };
