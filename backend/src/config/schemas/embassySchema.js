// Ambasade i diplomate (REQ-SW-652, REQ-SW-653). Samo nove tabele.
async function ensureEmbassySchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_embassies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      host_state_id INTEGER NOT NULL,
      level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
      invested REAL NOT NULL DEFAULT 0,
      built_turn INTEGER NOT NULL,
      UNIQUE (state_id, host_state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (host_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_embassies_simulation ON simulation_embassies(simulation_id);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_embassy_diplomats (
      engineer_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      embassy_id INTEGER NOT NULL,
      assigned_turn INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (engineer_id) REFERENCES simulation_engineers(id) ON DELETE CASCADE,
      FOREIGN KEY (embassy_id) REFERENCES simulation_embassies(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_embassy_diplomats_embassy ON simulation_embassy_diplomats(embassy_id);');
}

export { ensureEmbassySchema };
