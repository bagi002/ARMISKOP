async function ensureUnBudgetTransferSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_budget_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      from_state_id INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      transfer_type TEXT NOT NULL CHECK (transfer_type IN ('manual', 'tax', 'fine')),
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

async function ensureUnTreasurySynchronizationSchema(run) {
  await run(`
    CREATE TRIGGER IF NOT EXISTS sync_un_treasury_after_state_budget_update
    AFTER UPDATE OF starting_budget ON simulation_states
    BEGIN
      UPDATE simulation_un_organizations
      SET treasury_budget = MAX(NEW.starting_budget, 0)
      WHERE simulation_id = NEW.simulation_id AND un_state_id = NEW.id;
    END;
  `);

  await run(`
    CREATE TRIGGER IF NOT EXISTS sync_un_treasury_after_organization_insert
    AFTER INSERT ON simulation_un_organizations
    BEGIN
      UPDATE simulation_un_organizations
      SET treasury_budget = COALESCE(
        (
          SELECT MAX(starting_budget, 0)
          FROM simulation_states
          WHERE simulation_id = NEW.simulation_id AND id = NEW.un_state_id
        ),
        0
      )
      WHERE simulation_id = NEW.simulation_id;
    END;
  `);

  await run(`
    CREATE TRIGGER IF NOT EXISTS sync_un_treasury_after_organization_state_change
    AFTER UPDATE OF un_state_id ON simulation_un_organizations
    BEGIN
      UPDATE simulation_un_organizations
      SET treasury_budget = COALESCE(
        (
          SELECT MAX(starting_budget, 0)
          FROM simulation_states
          WHERE simulation_id = NEW.simulation_id AND id = NEW.un_state_id
        ),
        0
      )
      WHERE simulation_id = NEW.simulation_id;
    END;
  `);
}

// Postojece baze imaju CHECK bez tipa 'fine', pa se tabela prepisuje uz
// ocuvanje svih zabelezenih transfera.
async function ensureUnBudgetTransferFineSupport(run, all) {
  const [transferTableRow] = await all(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'simulation_un_budget_transfers';
  `);

  if (!transferTableRow || String(transferTableRow.sql ?? '').includes("'fine'")) {
    return;
  }

  await run('PRAGMA foreign_keys = OFF;');
  await run('ALTER TABLE simulation_un_budget_transfers RENAME TO simulation_un_budget_transfers_legacy;');
  await ensureUnBudgetTransferSchema(run);
  await run(`
    INSERT INTO simulation_un_budget_transfers (
      id,
      simulation_id,
      from_state_id,
      amount,
      transfer_type,
      resolution_id,
      transfer_year,
      transfer_month,
      created_at
    )
    SELECT
      id,
      simulation_id,
      from_state_id,
      amount,
      transfer_type,
      resolution_id,
      transfer_year,
      transfer_month,
      created_at
    FROM simulation_un_budget_transfers_legacy;
  `);
  await run('DROP TABLE simulation_un_budget_transfers_legacy;');
  await run('PRAGMA foreign_keys = ON;');
}

export {
  ensureUnBudgetTransferFineSupport,
  ensureUnBudgetTransferSchema,
  ensureUnTreasurySynchronizationSchema
};
