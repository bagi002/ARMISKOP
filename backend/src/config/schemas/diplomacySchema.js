// Diplomatija (REQ-SW-361..368): odnosi parova drzava, istorija dogadjaja, reputacija, sporazumi i ponude.
// Drzave nisu strani kljucevi da brisanje drzave ne bi pucalo; citanja filtriraju postojece drzave.
const DIPLOMACY_TABLES = [
  `CREATE TABLE IF NOT EXISTS simulation_relations (
    simulation_id INTEGER NOT NULL,
    state_a_id INTEGER NOT NULL,
    state_b_id INTEGER NOT NULL,
    value REAL NOT NULL DEFAULT 0,
    updated_turn INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (simulation_id, state_a_id, state_b_id),
    CHECK (state_a_id < state_b_id),
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  // Odnos para na kraju poteza za grafikon (REQ-SW-1391); red 0:0 znaci da je potez zabiljezen.
  `CREATE TABLE IF NOT EXISTS simulation_relation_turn_stats (
    simulation_id INTEGER NOT NULL,
    turn_number INTEGER NOT NULL,
    state_a_id INTEGER NOT NULL,
    state_b_id INTEGER NOT NULL,
    value REAL NOT NULL,
    PRIMARY KEY (simulation_id, state_a_id, state_b_id, turn_number),
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_relation_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    turn_number INTEGER NOT NULL DEFAULT 0,
    state_a_id INTEGER NOT NULL,
    state_b_id INTEGER,
    kind TEXT NOT NULL,
    relation_delta REAL NOT NULL DEFAULT 0,
    reputation_delta REAL NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    ref_key TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_relation_events_ref
    ON simulation_relation_events (simulation_id, ref_key) WHERE ref_key IS NOT NULL;`,
  `CREATE INDEX IF NOT EXISTS idx_relation_events_turn ON simulation_relation_events (simulation_id, turn_number);`,
  `CREATE TABLE IF NOT EXISTS simulation_reputation (
    simulation_id INTEGER NOT NULL,
    state_id INTEGER NOT NULL,
    value REAL NOT NULL DEFAULT 70,
    PRIMARY KEY (simulation_id, state_id),
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS simulation_treaties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('non_aggression', 'passage', 'alliance', 'trade')),
    state_a_id INTEGER NOT NULL,
    state_b_id INTEGER NOT NULL,
    parties_json TEXT NOT NULL DEFAULT '[]',
    grantee_state_id INTEGER,
    terms_json TEXT NOT NULL DEFAULT '{}',
    offer_id INTEGER,
    start_turn INTEGER NOT NULL,
    end_turn INTEGER,
    notice_turn INTEGER,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled', 'broken')),
    ended_turn INTEGER,
    end_reason TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE INDEX IF NOT EXISTS idx_treaties_active ON simulation_treaties (simulation_id, status);`,
  `CREATE TABLE IF NOT EXISTS simulation_treaty_offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    simulation_id INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('non_aggression', 'passage', 'alliance', 'trade', 'ultimatum', 'alliance_call')),
    from_state_id INTEGER NOT NULL,
    to_state_id INTEGER NOT NULL,
    terms_json TEXT NOT NULL DEFAULT '{}',
    war_id INTEGER,
    created_turn INTEGER NOT NULL,
    deadline_turn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'withdrawn')),
    resolved_turn INTEGER,
    result_note TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`,
  `CREATE INDEX IF NOT EXISTS idx_treaty_offers_pending ON simulation_treaty_offers (simulation_id, status);`,
  `CREATE TABLE IF NOT EXISTS simulation_diplomacy_seeds (
    simulation_id INTEGER PRIMARY KEY,
    seeded_turn INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
  );`
];

async function ensureDiplomacySchema(run) {
  for (const statement of DIPLOMACY_TABLES) {
    await run(statement);
  }
}

export { ensureDiplomacySchema };
