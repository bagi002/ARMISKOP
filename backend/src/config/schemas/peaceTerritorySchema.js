async function ensurePeaceTerritorySchema(run, all) {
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
  await ensurePeaceMapColumns(run, all);
  await ensurePeaceZoneSettlementSchema(run, all);
}

async function addMissingColumn(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

async function ensurePeaceMapColumns(run, all) {
  await addMissingColumn(run, all, 'simulation_war_peace_agreements', 'territorial_principle', 'TEXT');
  await addMissingColumn(run, all, 'simulation_war_peace_clauses', 'map_cells', 'TEXT');
  await addMissingColumn(run, all, 'simulation_war_peace_territory_movements', 'map_cells', 'TEXT');
}

async function ensurePeaceZoneSettlementSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_zone_settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      holder_state_id INTEGER NOT NULL,
      official_state_id INTEGER NOT NULL,
      holder_name_snapshot TEXT NOT NULL,
      official_name_snapshot TEXT NOT NULL,
      decision TEXT NOT NULL CHECK (decision IN ('annex', 'return')),
      cell_count INTEGER NOT NULL CHECK (cell_count >= 0),
      amount_km2 INTEGER NOT NULL CHECK (amount_km2 >= 0),
      map_cells TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (holder_state_id) REFERENCES simulation_states(id),
      FOREIGN KEY (official_state_id) REFERENCES simulation_states(id),
      CHECK (holder_state_id != official_state_id)
    );
  `);
  await addMissingColumn(run, all, 'simulation_war_peace_zone_settlements', 'settlement_kind', "TEXT NOT NULL DEFAULT 'occupation'");
  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_zone_settlements_war
    ON simulation_war_peace_zone_settlements(war_id, agreement_id, id);
  `);
}

export { ensurePeaceTerritorySchema };
