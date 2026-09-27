// Mera UN rezolucije sa parametrima; rezolucija se cuva kao policy bez trajnih pravila.
async function ensureUnMeasureSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_resolution_measures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL UNIQUE,
      measure_type TEXT NOT NULL CHECK (
        measure_type IN ('war_entry', 'economic_aid', 'war_neutrality', 'arms_trade_embargo', 'financial_sanctions')
      ),
      war_id INTEGER,
      war_side TEXT CHECK (war_side IS NULL OR war_side IN ('A', 'B')),
      state_ids TEXT NOT NULL DEFAULT '[]',
      state_names TEXT NOT NULL DEFAULT '[]',
      amount_per_state REAL,
      installment_count INTEGER,
      paid_installments INTEGER NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      deferred_turns INTEGER NOT NULL DEFAULT 0,
      result TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE SET NULL
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_measures_type
    ON simulation_un_resolution_measures(simulation_id, measure_type);
  `);
}

export { ensureUnMeasureSchema };
