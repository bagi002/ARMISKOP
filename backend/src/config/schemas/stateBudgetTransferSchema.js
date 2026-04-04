async function ensureStateBudgetTransferSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_budget_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      from_state_id INTEGER NOT NULL,
      to_state_id INTEGER NOT NULL,
      transfer_mode TEXT NOT NULL CHECK (transfer_mode IN ('grant', 'credit')),
      principal_amount REAL NOT NULL CHECK (principal_amount > 0),
      interest_percent REAL NOT NULL DEFAULT 0 CHECK (interest_percent >= 0),
      installment_count INTEGER NOT NULL DEFAULT 0 CHECK (installment_count >= 0),
      installment_amount REAL NOT NULL DEFAULT 0 CHECK (installment_amount >= 0),
      remaining_amount REAL NOT NULL DEFAULT 0 CHECK (remaining_amount >= 0),
      paid_installments INTEGER NOT NULL DEFAULT 0 CHECK (paid_installments >= 0),
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('active', 'completed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (from_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (to_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      CHECK (from_state_id != to_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_state_budget_transfers_simulation
    ON simulation_state_budget_transfers(simulation_id, created_at DESC, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_state_budget_transfers_credit_due
    ON simulation_state_budget_transfers(simulation_id, transfer_mode, status, id);
  `);
}

export { ensureStateBudgetTransferSchema };
