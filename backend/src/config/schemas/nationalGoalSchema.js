// Nacionalni ciljevi drzave iz scenarija (REQ-SW-686) + raspored po godinama (REQ-SW-704).
async function ensureNationalGoalSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      priority INTEGER NOT NULL,
      params_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_state_goals_state ON simulation_state_goals(state_id, priority);');
  await run('CREATE INDEX IF NOT EXISTS idx_state_goals_sim ON simulation_state_goals(simulation_id, state_id);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_goal_schedules (
      state_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      schedule_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensureNationalGoalSchema };
