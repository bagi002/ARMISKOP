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
      resolution_type TEXT NOT NULL DEFAULT 'policy' CHECK (resolution_type IN ('policy', 'repeal')),
      repeals_resolution_id INTEGER,
      replaces_resolution_id INTEGER,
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
      is_revoked INTEGER NOT NULL DEFAULT 0 CHECK (is_revoked IN (0, 1)),
      revoked_year INTEGER,
      revoked_month INTEGER,
      revoked_by_resolution_id INTEGER,
      rules_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (proposer_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (target_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL,
      FOREIGN KEY (repeals_resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL,
      FOREIGN KEY (replaces_resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL,
      FOREIGN KEY (revoked_by_resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL,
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

async function ensureUnResolutionRevocationSchema(run, all) {
  const resolutionColumns = await all('PRAGMA table_info(simulation_un_resolutions);');
  const addedColumns = [
    { name: 'is_revoked', definition: 'INTEGER NOT NULL DEFAULT 0 CHECK (is_revoked IN (0, 1))' },
    { name: 'revoked_year', definition: 'INTEGER' },
    { name: 'revoked_month', definition: 'INTEGER' },
    { name: 'resolution_type', definition: "TEXT NOT NULL DEFAULT 'policy' CHECK (resolution_type IN ('policy', 'repeal'))" },
    { name: 'repeals_resolution_id', definition: 'INTEGER REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL' },
    { name: 'replaces_resolution_id', definition: 'INTEGER REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL' },
    { name: 'revoked_by_resolution_id', definition: 'INTEGER REFERENCES simulation_un_resolutions(id) ON DELETE SET NULL' },
    { name: 'rules_version', definition: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'peacekeeping_war_id', definition: 'INTEGER REFERENCES simulation_wars(id) ON DELETE SET NULL' },
    { name: 'war_mandate_war_id', definition: 'INTEGER REFERENCES simulation_wars(id) ON DELETE SET NULL' },
    { name: 'war_mandate_side', definition: "TEXT CHECK (war_mandate_side IS NULL OR war_mandate_side IN ('A', 'B'))" },
    {
      name: 'war_mandate_mission_mode',
      definition: "TEXT CHECK (war_mandate_mission_mode IS NULL OR war_mandate_mission_mode IN ('full_support', 'restore_territory', 'defend_only'))"
    },
    {
      name: 'peacekeeping_duration_turns',
      definition: 'INTEGER CHECK (peacekeeping_duration_turns IS NULL OR (peacekeeping_duration_turns >= 1 AND peacekeeping_duration_turns <= 60))'
    }
  ];

  for (const addedColumn of addedColumns) {
    if (resolutionColumns.some((column) => column.name === addedColumn.name)) {
      continue;
    }

    await run(`
      ALTER TABLE simulation_un_resolutions
      ADD COLUMN ${addedColumn.name} ${addedColumn.definition};
    `);
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolutions_repeal_target
    ON simulation_un_resolutions(simulation_id, repeals_resolution_id, status);
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_resolutions_single_pending_repeal
    ON simulation_un_resolutions(simulation_id, repeals_resolution_id)
    WHERE resolution_type = 'repeal' AND status = 'pending';
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolutions_war_mandate
    ON simulation_un_resolutions(simulation_id, war_mandate_war_id, status);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolutions_replacement_target
    ON simulation_un_resolutions(simulation_id, replaces_resolution_id, status);
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_resolutions_single_pending_transition
    ON simulation_un_resolutions(
      simulation_id,
      COALESCE(repeals_resolution_id, replaces_resolution_id)
    )
    WHERE status = 'pending'
      AND (resolution_type = 'repeal' OR replaces_resolution_id IS NOT NULL);
  `);
}

// Mere rezolucije se cuvaju kao pojedinacni redovi, tako da jedna rezolucija
// moze imati vise obaveza i sankcija, ukljucujuci poseban limit kolicine za
// svaku kategoriju naoruzanja.
async function ensureUnResolutionRuleSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_resolution_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL,
      rule_kind TEXT NOT NULL CHECK (rule_kind IN ('restriction', 'limit', 'sanction')),
      rule_type TEXT NOT NULL CHECK (
        rule_type IN (
          'market_embargo',
          'category_embargo',
          'un_tax',
          'budget_fine',
          'army_points_limit',
          'territory_limit',
          'category_quantity_limit'
        )
      ),
      category TEXT,
      amount REAL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      UNIQUE (resolution_id, rule_kind, rule_type, category)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_rules_simulation
    ON simulation_un_resolution_rules(simulation_id, resolution_id, rule_kind);
  `);
}

export { ensureUnResolutionRevocationSchema, ensureUnResolutionRuleSchema, ensureUnResolutionSchema };
