import { ensureCompanyDemandSchema } from './companyDemandSchema.js';
import { ensureTenderSchema } from './tenderSchema.js';

// Tabele nabavke (REQ-SW-161..164): pregovori, ugovori, serije, rate, uplate, rezervacije i predaje.
const PROCUREMENT_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_procurement_negotiations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    state_id INTEGER NOT NULL,
    army_id INTEGER,
    group_id INTEGER,
    holding_distribution TEXT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    desired_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'offered',
    round INTEGER NOT NULL DEFAULT 1,
    offer_version INTEGER NOT NULL DEFAULT 1,
    discount REAL NOT NULL DEFAULT 0,
    variants_json TEXT NOT NULL DEFAULT '[]',
    director_message TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'rules',
    origin TEXT NOT NULL DEFAULT 'gm',
    rejection_code TEXT,
    request_key TEXT,
    created_turn INTEGER NOT NULL,
    expires_turn INTEGER NOT NULL,
    contract_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    negotiation_id INTEGER NOT NULL UNIQUE,
    state_id INTEGER NOT NULL,
    army_id INTEGER,
    group_id INTEGER,
    holding_distribution TEXT,
    quantity INTEGER NOT NULL,
    total_value REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    escrow REAL NOT NULL DEFAULT 0,
    paid_total REAL NOT NULL DEFAULT 0,
    refunded_total REAL NOT NULL DEFAULT 0,
    delivered_value REAL NOT NULL DEFAULT 0,
    penalties_total REAL NOT NULL DEFAULT 0,
    signed_turn INTEGER NOT NULL,
    unpaid_since_turn INTEGER,
    terms_json TEXT NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES simulation_companies(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    seq INTEGER NOT NULL,
    due_turn INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL,
    pricing_json TEXT NOT NULL DEFAULT '{}',
    from_stock INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    ready_quantity INTEGER NOT NULL DEFAULT 0,
    delivered_turn INTEGER,
    late_turns INTEGER NOT NULL DEFAULT 0,
    penalty_paid REAL NOT NULL DEFAULT 0,
    buyer_delay_turns INTEGER NOT NULL DEFAULT 0,
    UNIQUE (contract_id, seq),
    FOREIGN KEY (contract_id) REFERENCES simulation_procurement_contracts(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_installments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    seq INTEGER NOT NULL,
    due_turn INTEGER NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'due',
    paid_turn INTEGER,
    UNIQUE (contract_id, seq),
    FOREIGN KEY (contract_id) REFERENCES simulation_procurement_contracts(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    amount REAL NOT NULL,
    turn INTEGER NOT NULL,
    idempotency_key TEXT UNIQUE,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES simulation_procurement_contracts(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER NOT NULL,
    inventory_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    FOREIGN KEY (batch_id) REFERENCES simulation_procurement_batches(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_deliveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    batch_id INTEGER NOT NULL UNIQUE,
    quantity INTEGER NOT NULL,
    value REAL NOT NULL,
    cost REAL NOT NULL DEFAULT 0,
    turn INTEGER NOT NULL,
    army_id INTEGER,
    group_id INTEGER,
    FOREIGN KEY (contract_id) REFERENCES simulation_procurement_contracts(id) ON DELETE CASCADE
  );`,
  'CREATE INDEX IF NOT EXISTS idx_procurement_contracts_sim ON simulation_procurement_contracts(simulation_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_negotiations_sim ON simulation_procurement_negotiations(simulation_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_deliveries_contract ON simulation_procurement_deliveries(contract_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_payments_contract ON simulation_procurement_payments(contract_id, turn);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_installments_status_due ON simulation_procurement_installments(status, due_turn);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_batches_status_due ON simulation_procurement_batches(status, due_turn);',
  'CREATE INDEX IF NOT EXISTS idx_procurement_reservations_batch ON simulation_procurement_reservations(batch_id);'
];

async function ensureProcurementSchema(run, all) {
  for (const statement of PROCUREMENT_TABLES) {
    await run(statement);
  }
  await ensureCompanyDemandSchema(run);
  await ensureTenderSchema(run, all);
  // Nabavna vrednost isporucene robe (COGS) za obracunsku dobit.
  const columns = await all('PRAGMA table_info(simulation_procurement_deliveries);');
  if (!columns.some((column) => column.name === 'cost')) {
    await run('ALTER TABLE simulation_procurement_deliveries ADD COLUMN cost REAL NOT NULL DEFAULT 0;');
  }
  // Poslednja kontraponuda drzave i ishod (REQ-SW-178).
  const negotiationColumns = await all('PRAGMA table_info(simulation_procurement_negotiations);');
  if (!negotiationColumns.some((column) => column.name === 'counter_json')) {
    await run('ALTER TABLE simulation_procurement_negotiations ADD COLUMN counter_json TEXT;');
  }
  // Uplate kupca idu odmah firmi (REQ-SW-190). Stari ugovori su drzali uplate kod sebe:
  // funds_pending je iznos koji firma jos treba da dobije pri sledecem potezu.
  const contractColumns = await all('PRAGMA table_info(simulation_procurement_contracts);');
  if (!contractColumns.some((column) => column.name === 'funds_pending')) {
    await run('ALTER TABLE simulation_procurement_contracts ADD COLUMN funds_pending REAL NOT NULL DEFAULT 0;');
    await run("UPDATE simulation_procurement_contracts SET funds_pending = MAX(0, escrow) WHERE status NOT IN ('completed', 'cancelled');");
    if (contractColumns.some((column) => column.name === 'advance_balance')) {
      await run('UPDATE simulation_procurement_contracts SET escrow = escrow + advance_balance, advance_balance = 0;');
    }
  }
  // Iznos koji firma zadrzava kada kupac ne plati, do troska vec proizvedenog (REQ-SW-191).
  if (!contractColumns.some((column) => column.name === 'retained_total')) {
    await run('ALTER TABLE simulation_procurement_contracts ADD COLUMN retained_total REAL NOT NULL DEFAULT 0;');
  }
  // Raspored u jedinice bira se tek posle potpisa (REQ-SW-205).
  if (!contractColumns.some((column) => column.name === 'allocation_pending')) {
    await run('ALTER TABLE simulation_procurement_contracts ADD COLUMN allocation_pending INTEGER NOT NULL DEFAULT 0;');
  }
  // Potezi kasnjenja serije koje je izazvao kupac ne ulaze u penal firme (REQ-SW-223).
  const batchColumns = await all('PRAGMA table_info(simulation_procurement_batches);');
  if (!batchColumns.some((column) => column.name === 'buyer_delay_turns')) {
    await run('ALTER TABLE simulation_procurement_batches ADD COLUMN buyer_delay_turns INTEGER NOT NULL DEFAULT 0;');
  }
}

export { ensureProcurementSchema };
