async function ensurePeaceTerritorySchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_territory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      clause_id INTEGER NOT NULL,
      movement_sequence INTEGER NOT NULL CHECK (movement_sequence > 0),
      movement_kind TEXT NOT NULL CHECK (movement_kind IN ('direct', 'restoration')),
      from_state_id INTEGER NOT NULL,
      to_state_id INTEGER NOT NULL,
      from_state_name_snapshot TEXT NOT NULL,
      to_state_name_snapshot TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK (amount > 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (clause_id) REFERENCES simulation_war_peace_clauses(id) ON DELETE CASCADE,
      FOREIGN KEY (from_state_id) REFERENCES simulation_states(id),
      FOREIGN KEY (to_state_id) REFERENCES simulation_states(id),
      UNIQUE (clause_id, movement_sequence),
      CHECK (from_state_id != to_state_id)
    );
  `);

  await run(`
    INSERT OR IGNORE INTO simulation_war_peace_territory_movements (
      simulation_id, war_id, agreement_id, clause_id, movement_sequence, movement_kind,
      from_state_id, to_state_id, from_state_name_snapshot, to_state_name_snapshot, amount
    )
    SELECT c.simulation_id, a.war_id, c.agreement_id, c.id, 1, 'direct',
      source.state_id, target.state_id, c.from_state_name_snapshot, c.to_state_name_snapshot,
      CAST(c.amount AS INTEGER)
    FROM simulation_war_peace_clauses c
    INNER JOIN simulation_war_peace_agreements a ON a.id = c.agreement_id
    INNER JOIN simulation_war_participants source ON source.id = c.from_participant_id
    INNER JOIN simulation_war_participants target ON target.id = c.to_participant_id
    WHERE COALESCE(c.clause_kind, c.clause_type) = 'territory_transfer'
      AND source.state_id IS NOT NULL AND target.state_id IS NOT NULL AND c.amount > 0;
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_territory_movements_war
    ON simulation_war_peace_territory_movements(war_id, agreement_id, clause_id);
  `);
}

export { ensurePeaceTerritorySchema };
