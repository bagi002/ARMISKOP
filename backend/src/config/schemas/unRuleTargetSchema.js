// Svako trajno pravilo ima sopstveni cilj (REQ-SW-204): sve clanice ili jedna clanica.
// Sankcije nemaju cilj, jer pogadjaju clanicu koja krsi obavezu iz iste rezolucije.
const RULE_COLUMNS = `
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
  target_scope TEXT NOT NULL DEFAULT 'global' CHECK (target_scope IN ('global', 'state')),
  target_state_id INTEGER,
  FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
  FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE
`;

// Raniji model je imao jedan cilj po rezoluciji; cilj se prenosi na njena pravila (osim sankcija).
async function addRuleTargetColumns(run, all) {
  const columns = await all('PRAGMA table_info(simulation_un_resolution_rules);');
  if (columns.some((column) => column.name === 'target_scope')) return;

  await run('BEGIN TRANSACTION;');
  try {
    await run(`CREATE TABLE simulation_un_resolution_rules_next (${RULE_COLUMNS});`);
    await run(`
      INSERT INTO simulation_un_resolution_rules_next (
        id, simulation_id, resolution_id, rule_kind, rule_type, category, amount, created_at, target_scope, target_state_id
      )
      SELECT
        rule.id, rule.simulation_id, rule.resolution_id, rule.rule_kind, rule.rule_type, rule.category, rule.amount, rule.created_at,
        CASE WHEN rule.rule_kind <> 'sanction' AND res.target_scope = 'state' AND res.target_state_id IS NOT NULL THEN 'state' ELSE 'global' END,
        CASE WHEN rule.rule_kind <> 'sanction' AND res.target_scope = 'state' THEN res.target_state_id ELSE NULL END
      FROM simulation_un_resolution_rules rule
      LEFT JOIN simulation_un_resolutions res ON res.id = rule.resolution_id;
    `);
    await run('DROP TABLE simulation_un_resolution_rules;');
    await run('ALTER TABLE simulation_un_resolution_rules_next RENAME TO simulation_un_resolution_rules;');
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function ensureUnRuleTargetSchema(run, all) {
  await addRuleTargetColumns(run, all);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_rules_simulation
    ON simulation_un_resolution_rules(simulation_id, resolution_id, rule_kind);
  `);
  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_un_resolution_rules_unique_target
    ON simulation_un_resolution_rules(resolution_id, rule_kind, rule_type, COALESCE(category, ''), COALESCE(target_state_id, 0));
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_resolution_rules_target
    ON simulation_un_resolution_rules(simulation_id, target_state_id);
  `);
}

export { ensureUnRuleTargetSchema };
