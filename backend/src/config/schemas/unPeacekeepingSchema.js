// Kontingenti mirovne misije: bataljon pod UN komandom na ogranicen period (REQ-SW-554).
async function ensureUnPeacekeepingSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_peacekeeping_contingents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL,
      contributor_state_id INTEGER NOT NULL,
      source_army_id INTEGER NOT NULL,
      group_id INTEGER NOT NULL,
      un_army_id INTEGER NOT NULL,
      start_turn INTEGER NOT NULL,
      return_turn INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned', 'lost')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      FOREIGN KEY (contributor_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (source_army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES simulation_army_groups(id) ON DELETE CASCADE,
      FOREIGN KEY (un_army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_peacekeeping_active
    ON simulation_un_peacekeeping_contingents(simulation_id, status, return_turn);
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_peacekeeping_active_group
    ON simulation_un_peacekeeping_contingents(simulation_id, group_id)
    WHERE status = 'active';
  `);
}

export { ensureUnPeacekeepingSchema };
