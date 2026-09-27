const CLAUSE_COLUMNS = [
  'id', 'simulation_id', 'agreement_id', 'sequence_number', 'clause_type', 'clause_kind', 'title', 'description',
  'from_participant_id', 'to_participant_id', 'from_state_name_snapshot', 'to_state_name_snapshot', 'amount',
  'installment_count', 'confederation_participant_id', 'member_state_id', 'member_state_name_snapshot',
  'created_at', 'map_cells', 'parameters'
];

// Tip odredbe se proverava u validaciji (zajednicki katalog), pa tabela nema CHECK nad tipom.
function peaceClauseTableSql(tableName) {
  return `
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      sequence_number INTEGER NOT NULL CHECK (sequence_number > 0),
      clause_type TEXT NOT NULL,
      clause_kind TEXT NOT NULL DEFAULT 'general',
      title TEXT,
      description TEXT,
      from_participant_id INTEGER,
      to_participant_id INTEGER,
      from_state_name_snapshot TEXT,
      to_state_name_snapshot TEXT,
      amount REAL,
      installment_count INTEGER,
      confederation_participant_id INTEGER,
      member_state_id INTEGER,
      member_state_name_snapshot TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      map_cells TEXT,
      parameters TEXT,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (from_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (to_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (confederation_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL,
      UNIQUE (agreement_id, sequence_number)
    );
  `;
}

// Starije baze imaju CHECK sa samo pet tipova odredbi. Nova tabela se puni pa preimenuje
// (bez RENAME stare), da reparacije i teritorijalni pokreti i dalje referenciraju odredbe.
async function removePeaceClauseTypeChecks(run, all) {
  const [row] = await all("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'simulation_war_peace_clauses';");
  const sql = String(row?.sql ?? '');
  if (!row || (!sql.includes('clause_type IN') && !sql.includes('clause_kind IN'))) return;

  const existing = new Set((await all('PRAGMA table_info(simulation_war_peace_clauses);')).map((column) => column.name));
  const columns = CLAUSE_COLUMNS.filter((column) => existing.has(column)).join(', ');
  await run('PRAGMA foreign_keys = OFF;');
  await run('DROP TABLE IF EXISTS simulation_war_peace_clauses_next;');
  await run(peaceClauseTableSql('simulation_war_peace_clauses_next'));
  await run(`INSERT INTO simulation_war_peace_clauses_next (${columns}) SELECT ${columns} FROM simulation_war_peace_clauses;`);
  await run('DROP TABLE simulation_war_peace_clauses;');
  await run('ALTER TABLE simulation_war_peace_clauses_next RENAME TO simulation_war_peace_clauses;');
  await run('PRAGMA foreign_keys = ON;');
}

async function ensurePeaceObligationSchema(run, all) {
  await removePeaceClauseTypeChecks(run, all);
  const columns = await all('PRAGMA table_info(simulation_war_peace_clauses);');
  if (!columns.some((column) => column.name === 'parameters')) {
    await run('ALTER TABLE simulation_war_peace_clauses ADD COLUMN parameters TEXT;');
  }

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_peace_obligations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      clause_id INTEGER NOT NULL UNIQUE,
      obligation_type TEXT NOT NULL CHECK (obligation_type IN ('income_tribute', 'arms_limitation', 'non_aggression', 'demilitarized_zone')),
      first_state_id INTEGER,
      second_state_id INTEGER,
      first_state_name_snapshot TEXT,
      second_state_name_snapshot TEXT,
      weapon_category TEXT,
      max_quantity INTEGER,
      percent REAL,
      map_cells TEXT,
      paid_amount REAL NOT NULL DEFAULT 0,
      starts_turn_number INTEGER NOT NULL,
      until_turn_number INTEGER NOT NULL,
      until_year INTEGER NOT NULL,
      until_month INTEGER NOT NULL CHECK (until_month BETWEEN 1 AND 12),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (clause_id) REFERENCES simulation_war_peace_clauses(id) ON DELETE CASCADE,
      FOREIGN KEY (first_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (second_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_obligations_active
    ON simulation_peace_obligations(simulation_id, obligation_type, until_turn_number);
  `);
}

export { ensurePeaceObligationSchema, peaceClauseTableSql };
