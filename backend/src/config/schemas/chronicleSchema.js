// Hronika (REQ-SW-238, REQ-SW-240): dogadjaji sa jedinstvenim kljucem i izdanja po potezu.
async function ensureChronicleSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_chronicle_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      event_key TEXT NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      importance INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, event_key)
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_chronicle_events_turn
    ON simulation_chronicle_events(simulation_id, turn_number);`);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_chronicle_editions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      headline TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '{}',
      stats TEXT NOT NULL DEFAULT '[]',
      snapshot TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, turn_number)
    );
  `);
  // Pojedinacna ulaganja u fabrike za vest o najvecem ulaganju poteza (REQ-SW-285).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_factory_investments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      factory_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      amount REAL NOT NULL,
      xp_before REAL NOT NULL,
      xp_after REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_factory_investments_turn
    ON simulation_factory_investments(simulation_id, turn_number);`);
  await run(`CREATE INDEX IF NOT EXISTS idx_factory_investments_factory
    ON simulation_factory_investments(factory_id, turn_number DESC);`);
}

export { ensureChronicleSchema };
