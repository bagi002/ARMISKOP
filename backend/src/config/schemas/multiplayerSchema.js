async function ensureColumn(run, all, table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table});`);
  if (!columns.some((entry) => entry.name === column)) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

async function ensureMultiplayerSchema(run, all) {
  await ensureColumn(run, all, 'simulations', 'mode', "TEXT NOT NULL DEFAULT 'single'");
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      color TEXT,
      seat_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_players_simulation ON simulation_players(simulation_id, seat_order);');
  await ensureColumn(run, all, 'simulation_states', 'player_id', 'INTEGER REFERENCES simulation_players(id) ON DELETE SET NULL');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_turn_readiness (
      simulation_id INTEGER NOT NULL,
      player_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      ready_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (simulation_id, player_id, turn_number),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (player_id) REFERENCES simulation_players(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_multiplayer_proposals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('budget_transfer', 'peace_agreement', 'war_participants')),
      payload_json TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      proposer_player_id INTEGER NOT NULL,
      required_player_ids TEXT NOT NULL,
      approved_player_ids TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'failed', 'cancelled')),
      result_message TEXT,
      created_turn INTEGER NOT NULL DEFAULT 0,
      resolved_turn INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (proposer_player_id) REFERENCES simulation_players(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_multiplayer_proposals_status
    ON simulation_multiplayer_proposals(simulation_id, status, id);
  `);
}

export { ensureMultiplayerSchema };
