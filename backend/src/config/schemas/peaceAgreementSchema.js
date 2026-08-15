async function ensurePeaceAgreementSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      scope TEXT NOT NULL CHECK (scope IN ('partial', 'comprehensive')),
      signed_turn_number INTEGER NOT NULL CHECK (signed_turn_number >= 0),
      signed_year INTEGER NOT NULL,
      signed_month INTEGER NOT NULL CHECK (signed_month BETWEEN 1 AND 12),
      ended_war INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      participant_id INTEGER NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('A', 'B')),
      state_name_snapshot TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('signatory', 'exit')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES simulation_war_participants(id) ON DELETE CASCADE,
      UNIQUE (agreement_id, participant_id, role)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_agreements_war
    ON simulation_war_peace_agreements(war_id, signed_turn_number DESC, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_parties_agreement
    ON simulation_war_peace_parties(agreement_id, role, id);
  `);
}

export { ensurePeaceAgreementSchema };
