async function ensureConfederationDissolutionSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_confederation_dissolution_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
      confederation_state_id INTEGER NOT NULL REFERENCES simulation_states(id) ON DELETE CASCADE,
      proposer_state_id INTEGER NOT NULL REFERENCES simulation_states(id) ON DELETE CASCADE,
      previous_round_id INTEGER REFERENCES simulation_confederation_dissolution_rounds(id),
      created_turn INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('voting', 'superseded', 'rejected', 'vetoed', 'applied')),
      terms_json TEXT NOT NULL,
      note TEXT NOT NULL,
      members_json TEXT NOT NULL,
      votes_json TEXT NOT NULL,
      outcome_json TEXT,
      inventory_json TEXT NOT NULL
    );
  `);
  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_confederation_dissolution_open
      ON simulation_confederation_dissolution_rounds (simulation_id, confederation_state_id)
      WHERE status = 'voting';
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_confederation_dissolution_history
      ON simulation_confederation_dissolution_rounds (simulation_id, confederation_state_id, id DESC);
  `);
}

export { ensureConfederationDissolutionSchema };
