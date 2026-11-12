// MMF kredit je prvo predlog (bez rezolucije), a isplacuje ga usvojena rezolucija koja ga navodi (REQ-SW-257).
const IMF_LOAN_COLUMNS = `
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  simulation_id INTEGER NOT NULL,
  resolution_id INTEGER,
  to_state_id INTEGER NOT NULL,
  proposer_state_id INTEGER,
  principal_amount REAL NOT NULL CHECK (principal_amount > 0),
  interest_percent REAL NOT NULL DEFAULT 0 CHECK (interest_percent >= 0),
  installment_count INTEGER NOT NULL CHECK (installment_count > 0),
  installment_amount REAL NOT NULL CHECK (installment_amount > 0),
  remaining_amount REAL NOT NULL CHECK (remaining_amount >= 0),
  paid_installments INTEGER NOT NULL DEFAULT 0 CHECK (paid_installments >= 0),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'active', 'completed', 'unfunded', 'withdrawn')),
  proposed_year INTEGER,
  proposed_month INTEGER,
  approved_year INTEGER,
  approved_month INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
  FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL,
  FOREIGN KEY (to_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
  FOREIGN KEY (proposer_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL
`;

const LEGACY_COLUMNS = `
  id, simulation_id, resolution_id, to_state_id, principal_amount, interest_percent, installment_count,
  installment_amount, remaining_amount, paid_installments, status, approved_year, approved_month, created_at
`;

// Raniji model: kredit je odmah isplacen uz obaveznu, jedinstvenu rezoluciju; tabela se prepisuje uz cuvanje kredita.
async function migrateLegacyImfLoans(run, all) {
  const [table] = await all("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'simulation_un_imf_loans';");
  if (!table || String(table.sql ?? '').includes("'proposed'")) return;

  // Bez iskljucenih stranih kljuceva DROP TABLE bi kaskadno obrisao istoriju otplata.
  await run('PRAGMA foreign_keys = OFF;');
  await run('BEGIN TRANSACTION;');
  try {
    await run(`CREATE TABLE simulation_un_imf_loans_next (${IMF_LOAN_COLUMNS});`);
    await run(`
      INSERT INTO simulation_un_imf_loans_next (${LEGACY_COLUMNS}, proposed_year, proposed_month)
      SELECT ${LEGACY_COLUMNS}, approved_year, approved_month FROM simulation_un_imf_loans;
    `);
    await run('DROP TABLE simulation_un_imf_loans;');
    await run('ALTER TABLE simulation_un_imf_loans_next RENAME TO simulation_un_imf_loans;');
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  } finally {
    await run('PRAGMA foreign_keys = ON;');
  }
}

async function ensureUnImfLoanSchema(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS simulation_un_imf_loans (${IMF_LOAN_COLUMNS});`);
  await migrateLegacyImfLoans(run, all);
  await run('CREATE INDEX IF NOT EXISTS idx_un_imf_loans_simulation ON simulation_un_imf_loans(simulation_id, status, id DESC);');
  await run('CREATE INDEX IF NOT EXISTS idx_un_imf_loans_state ON simulation_un_imf_loans(simulation_id, to_state_id, status, id DESC);');
  await run('CREATE INDEX IF NOT EXISTS idx_un_imf_loans_resolution ON simulation_un_imf_loans(simulation_id, resolution_id);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_imf_loan_installments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      loan_id INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      payment_year INTEGER,
      payment_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (loan_id) REFERENCES simulation_un_imf_loans(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_imf_loan_installments_simulation
    ON simulation_un_imf_loan_installments(simulation_id, payment_year DESC, payment_month DESC, id DESC);
  `);
}

export { ensureUnImfLoanSchema };
