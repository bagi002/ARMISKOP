// Iskoristena prava veta clanica KF (REQ-SW-897): jedan veto po clanici na dvije godine.
async function ensureConfederationVetoSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_confederation_vetoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      member_state_id INTEGER NOT NULL,
      subject_kind TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      blocked TEXT NOT NULL,
      used_turn INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_confederation_vetoes_member
    ON simulation_confederation_vetoes(simulation_id, member_state_id);
  `);
}

export { ensureConfederationVetoSchema };
