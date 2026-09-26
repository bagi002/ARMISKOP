import { ensurePeaceTerritorySchema } from './peaceTerritorySchema.js';

async function ensurePeaceAgreementColumns(run, all) {
  const columns = await all('PRAGMA table_info(simulation_war_peace_agreements);');
  const additions = [
    [
      'agreement_type',
      "ALTER TABLE simulation_war_peace_agreements ADD COLUMN agreement_type TEXT NOT NULL DEFAULT 'partial' CHECK (agreement_type IN ('partial', 'comprehensive', 'ceasefire'));"
    ],
    ['ceasefire_duration_months', 'ALTER TABLE simulation_war_peace_agreements ADD COLUMN ceasefire_duration_months INTEGER;'],
    ['ceasefire_until_turn_number', 'ALTER TABLE simulation_war_peace_agreements ADD COLUMN ceasefire_until_turn_number INTEGER;'],
    ['ceasefire_until_year', 'ALTER TABLE simulation_war_peace_agreements ADD COLUMN ceasefire_until_year INTEGER;'],
    ['ceasefire_until_month', 'ALTER TABLE simulation_war_peace_agreements ADD COLUMN ceasefire_until_month INTEGER;']
  ];

  for (const [columnName, statement] of additions) {
    if (!columns.some((column) => column.name === columnName)) {
      await run(statement);
    }
  }

  await run(`
    UPDATE simulation_war_peace_agreements
    SET agreement_type = scope
    WHERE scope = 'comprehensive' AND agreement_type = 'partial';
  `);
}

async function ensurePeaceClauseColumns(run, all) {
  const columns = await all('PRAGMA table_info(simulation_war_peace_clauses);');

  if (!columns.some((column) => column.name === 'clause_kind')) {
    await run(`
      ALTER TABLE simulation_war_peace_clauses
      ADD COLUMN clause_kind TEXT NOT NULL DEFAULT 'general'
      CHECK (clause_kind IN ('general', 'territory_transfer', 'territory_restoration', 'reparation', 'confederation_withdrawal'));
    `);
  }

  await run(`
    UPDATE simulation_war_peace_clauses
    SET clause_kind = clause_type
    WHERE clause_kind = 'general' AND clause_type != 'general';
  `);
}

async function ensurePeaceClauseSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_clauses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      sequence_number INTEGER NOT NULL CHECK (sequence_number > 0),
      clause_type TEXT NOT NULL CHECK (clause_type IN ('general', 'territory_transfer', 'territory_restoration', 'reparation', 'confederation_withdrawal')),
      clause_kind TEXT NOT NULL DEFAULT 'general' CHECK (clause_kind IN ('general', 'territory_transfer', 'territory_restoration', 'reparation', 'confederation_withdrawal')),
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
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (from_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (to_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (confederation_participant_id) REFERENCES simulation_war_participants(id) ON DELETE SET NULL,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL,
      UNIQUE (agreement_id, sequence_number)
    );
  `);

  await ensurePeaceClauseColumns(run, all);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_peace_reparations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      agreement_id INTEGER NOT NULL,
      clause_id INTEGER NOT NULL UNIQUE,
      debtor_state_id INTEGER NOT NULL,
      creditor_state_id INTEGER NOT NULL,
      debtor_name_snapshot TEXT NOT NULL,
      creditor_name_snapshot TEXT NOT NULL,
      total_amount REAL NOT NULL CHECK (total_amount > 0),
      installment_count INTEGER NOT NULL CHECK (installment_count > 0),
      installment_amount REAL NOT NULL CHECK (installment_amount > 0),
      remaining_amount REAL NOT NULL CHECK (remaining_amount >= 0),
      paid_installments INTEGER NOT NULL DEFAULT 0 CHECK (paid_installments >= 0),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES simulation_war_peace_agreements(id) ON DELETE CASCADE,
      FOREIGN KEY (clause_id) REFERENCES simulation_war_peace_clauses(id) ON DELETE CASCADE,
      FOREIGN KEY (debtor_state_id) REFERENCES simulation_states(id),
      FOREIGN KEY (creditor_state_id) REFERENCES simulation_states(id),
      CHECK (debtor_state_id != creditor_state_id)
    );
  `);

}

async function ensurePeaceAgreementSchema(run, all) {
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

  await ensurePeaceAgreementColumns(run, all);
  await ensurePeaceClauseSchema(run, all);
  await ensurePeaceTerritorySchema(run);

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

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_agreements_ceasefire
    ON simulation_war_peace_agreements(war_id, agreement_type, ceasefire_until_turn_number);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_clauses_agreement
    ON simulation_war_peace_clauses(agreement_id, sequence_number);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_peace_reparations_due
    ON simulation_war_peace_reparations(simulation_id, status, id);
  `);

}

export { ensurePeaceAgreementSchema };
