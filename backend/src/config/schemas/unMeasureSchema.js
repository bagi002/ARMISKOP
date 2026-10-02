// Mere sa parametrima su odredbe rezolucije: jedna rezolucija moze imati vise mera (REQ-SW-203).
const MEASURE_COLUMNS = `
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  simulation_id INTEGER NOT NULL,
  resolution_id INTEGER NOT NULL,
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
`;

// Raniji model je dozvoljavao jednu meru po rezoluciji (UNIQUE resolution_id); tabela se prepisuje bez tog ogranicenja.
async function dropSingleMeasureConstraint(run, all) {
  const [table] = await all("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'simulation_un_resolution_measures';");
  if (!table || !/resolution_id\s+INTEGER\s+NOT\s+NULL\s+UNIQUE/i.test(table.sql)) return;

  await run('BEGIN TRANSACTION;');
  try {
    await run(`CREATE TABLE simulation_un_resolution_measures_next (${MEASURE_COLUMNS});`);
    await run('INSERT INTO simulation_un_resolution_measures_next SELECT * FROM simulation_un_resolution_measures;');
    await run('DROP TABLE simulation_un_resolution_measures;');
    await run('ALTER TABLE simulation_un_resolution_measures_next RENAME TO simulation_un_resolution_measures;');
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function ensureUnMeasureSchema(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS simulation_un_resolution_measures (${MEASURE_COLUMNS});`);
  await dropSingleMeasureConstraint(run, all);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_measures_type
    ON simulation_un_resolution_measures(simulation_id, measure_type);
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_measures_resolution
    ON simulation_un_resolution_measures(resolution_id);
  `);
}

export { ensureUnMeasureSchema };
