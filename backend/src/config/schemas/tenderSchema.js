// Tenderi drzava i ponude kompanija (REQ-SW-287..290).
const TENDER_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_procurement_tenders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    state_id INTEGER NOT NULL,
    army_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    deadline_turn INTEGER,
    min_attack REAL,
    min_defense REAL,
    min_health REAL,
    min_points REAL,
    status TEXT NOT NULL DEFAULT 'open',
    created_turn INTEGER NOT NULL,
    expires_turn INTEGER NOT NULL,
    awarded_bid_id INTEGER,
    contract_id INTEGER,
    auto_awarded INTEGER NOT NULL DEFAULT 0,
    group_id INTEGER,
    holding_distribution TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_procurement_tender_bids (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    tender_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'offered',
    product_id INTEGER,
    negotiation_id INTEGER,
    variant_id TEXT,
    project_id INTEGER,
    quantity INTEGER NOT NULL DEFAULT 0,
    unit_price REAL NOT NULL DEFAULT 0,
    total_value REAL NOT NULL DEFAULT 0,
    advance_amount REAL NOT NULL DEFAULT 0,
    advance_share REAL NOT NULL DEFAULT 0,
    first_delivery_turn INTEGER,
    last_delivery_turn INTEGER,
    attack REAL,
    defense REAL,
    health REAL,
    score REAL,
    reason TEXT,
    details_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );`,
  'CREATE INDEX IF NOT EXISTS idx_tenders_sim_status ON simulation_procurement_tenders(simulation_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_tender_bids_tender ON simulation_procurement_tender_bids(tender_id);'
];

// Raspored izabran pri dodeli tendera sa razvojem (REQ-SW-295) prenosi se na ugovor kada nastane.
// min_points: minimalni borbeni poeni po komadu (REQ-SW-296).
const TENDER_ALLOCATION_COLUMNS = [['group_id', 'INTEGER'], ['holding_distribution', 'TEXT'], ['min_points', 'REAL']];

async function ensureTenderSchema(run, all) {
  for (const statement of TENDER_TABLES) {
    await run(statement);
  }
  const columns = await all('PRAGMA table_info(simulation_procurement_tenders);');
  for (const [name, type] of TENDER_ALLOCATION_COLUMNS) {
    if (!columns.some((column) => column.name === name)) await run(`ALTER TABLE simulation_procurement_tenders ADD COLUMN ${name} ${type};`);
  }
}

export { ensureTenderSchema };
