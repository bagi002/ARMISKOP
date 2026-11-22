// Raspored raspada KF na jednu clanicu (REQ-SW-648 / REQ-SW-667): 5 poteza mira.
async function ensureConfederationCollapseSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_confederation_collapse_schedule (
      simulation_id INTEGER NOT NULL,
      confederation_state_id INTEGER NOT NULL,
      collapse_turn INTEGER NOT NULL,
      created_turn INTEGER NOT NULL,
      PRIMARY KEY (simulation_id, confederation_state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (confederation_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensureConfederationCollapseSchema };
