async function ensureIndependenceSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_independence_crises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      confederation_state_id INTEGER NOT NULL,
      republic_state_id INTEGER NOT NULL,
      declared_turn INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('awaiting_response', 'war', 'peaceful', 'resolved')),
      war_id INTEGER,
      passage_turns INTEGER,
      split_percent REAL,
      target_army_id INTEGER,
      response_turn INTEGER,
      pending_decision_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (confederation_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (republic_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  const columns = await all('PRAGMA table_info(simulation_independence_crises);');
  for (const column of ['former_membership', 'war_outcome', 'vote_summary']) {
    if (!columns.some((entry) => entry.name === column)) {
      await run(`ALTER TABLE simulation_independence_crises ADD COLUMN ${column} TEXT;`);
    }
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_independence_crises_simulation
    ON simulation_independence_crises(simulation_id, status);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_independence_crises_confederation
    ON simulation_independence_crises(simulation_id, confederation_state_id, status);
  `);
}

export { ensureIndependenceSchema };
