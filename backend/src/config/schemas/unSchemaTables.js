async function ensureStateUnEntityFlagSchema(run, all) {
  const stateColumns = await all('PRAGMA table_info(simulation_states);');
  const hasUnEntityFlag = stateColumns.some((column) => column.name === 'is_un_entity');

  if (!hasUnEntityFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_un_entity INTEGER NOT NULL DEFAULT 0;
    `);
  }
}

async function ensureUnOrganizationSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_organizations (
      simulation_id INTEGER PRIMARY KEY,
      un_state_id INTEGER NOT NULL,
      treasury_budget REAL NOT NULL DEFAULT 0 CHECK (treasury_budget >= 0),
      next_resolution_number INTEGER NOT NULL DEFAULT 1000 CHECK (next_resolution_number >= 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (un_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_organizations_un_state
    ON simulation_un_organizations(un_state_id);
  `);
}

async function ensureUnMembershipSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      joined_year INTEGER,
      joined_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_memberships_simulation
    ON simulation_un_memberships(simulation_id, state_id);
  `);
}

async function ensureUnMembershipRequestSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_membership_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      requested_year INTEGER,
      requested_month INTEGER,
      resolved_year INTEGER,
      resolved_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_membership_requests_simulation
    ON simulation_un_membership_requests(simulation_id, status, id);
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_membership_request_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      request_id INTEGER NOT NULL,
      voter_state_id INTEGER NOT NULL,
      vote TEXT NOT NULL CHECK (vote IN ('yes', 'no')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (request_id) REFERENCES simulation_un_membership_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (voter_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (request_id, voter_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_membership_request_votes
    ON simulation_un_membership_request_votes(simulation_id, request_id, voter_state_id);
  `);
}

async function ensureUnResolutionSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_resolutions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      proposer_state_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'adopted', 'rejected')),
      target_scope TEXT NOT NULL DEFAULT 'global' CHECK (target_scope IN ('global', 'state')),
      target_state_id INTEGER,
      base_market_purchase_ban INTEGER NOT NULL DEFAULT 0 CHECK (base_market_purchase_ban IN (0, 1)),
      base_blocked_categories TEXT NOT NULL DEFAULT '[]',
      base_un_tax_percent REAL CHECK (base_un_tax_percent IS NULL OR (base_un_tax_percent >= 0 AND base_un_tax_percent <= 100)),
      condition_type TEXT CHECK (
        condition_type IS NULL
        OR condition_type IN ('army_points_max', 'category_quantity_max', 'territory_max')
      ),
      condition_category TEXT,
      condition_threshold REAL,
      conditional_market_purchase_ban INTEGER NOT NULL DEFAULT 0 CHECK (conditional_market_purchase_ban IN (0, 1)),
      conditional_blocked_categories TEXT NOT NULL DEFAULT '[]',
      conditional_un_tax_percent REAL CHECK (
        conditional_un_tax_percent IS NULL
        OR (conditional_un_tax_percent >= 0 AND conditional_un_tax_percent <= 100)
      ),
      created_year INTEGER,
      created_month INTEGER,
      decided_year INTEGER,
      decided_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (proposer_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (target_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL,
      UNIQUE (simulation_id, resolution_number),
      CHECK (
        (target_scope = 'global' AND target_state_id IS NULL)
        OR (target_scope = 'state' AND target_state_id IS NOT NULL)
      )
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolutions_simulation
    ON simulation_un_resolutions(simulation_id, status, resolution_number DESC);
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_resolution_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL,
      voter_state_id INTEGER NOT NULL,
      vote TEXT NOT NULL CHECK (vote IN ('yes', 'no')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      FOREIGN KEY (voter_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (resolution_id, voter_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_votes
    ON simulation_un_resolution_votes(simulation_id, resolution_id, voter_state_id);
  `);
}

async function ensureUnBudgetTransferSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_budget_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      from_state_id INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      transfer_type TEXT NOT NULL CHECK (transfer_type IN ('manual', 'tax')),
      resolution_id INTEGER,
      transfer_year INTEGER,
      transfer_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (from_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_budget_transfers_simulation
    ON simulation_un_budget_transfers(simulation_id, transfer_year DESC, transfer_month DESC, id DESC);
  `);
}

async function ensureUnImfLoanSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_imf_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL,
      to_state_id INTEGER NOT NULL,
      principal_amount REAL NOT NULL CHECK (principal_amount > 0),
      interest_percent REAL NOT NULL DEFAULT 0 CHECK (interest_percent >= 0),
      installment_count INTEGER NOT NULL CHECK (installment_count > 0),
      installment_amount REAL NOT NULL CHECK (installment_amount > 0),
      remaining_amount REAL NOT NULL CHECK (remaining_amount >= 0),
      paid_installments INTEGER NOT NULL DEFAULT 0 CHECK (paid_installments >= 0),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      approved_year INTEGER,
      approved_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      FOREIGN KEY (to_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, resolution_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_imf_loans_simulation
    ON simulation_un_imf_loans(simulation_id, status, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_imf_loans_state
    ON simulation_un_imf_loans(simulation_id, to_state_id, status, id DESC);
  `);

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

async function ensureUnTables(run, all) {
  await ensureStateUnEntityFlagSchema(run, all);
  await ensureUnOrganizationSchema(run);
  await ensureUnMembershipSchema(run);
  await ensureUnMembershipRequestSchema(run);
  await ensureUnResolutionSchema(run);
  await ensureUnBudgetTransferSchema(run);
  await ensureUnImfLoanSchema(run);
}

export { ensureUnTables };
