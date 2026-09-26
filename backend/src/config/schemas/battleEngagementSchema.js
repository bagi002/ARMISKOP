async function ensureBattleEngagementSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_battle_engagements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      battle_id INTEGER NOT NULL,
      side TEXT NOT NULL CHECK (side IN ('attacker', 'defender')),
      participant_id INTEGER NOT NULL,
      state_id INTEGER,
      state_name_snapshot TEXT NOT NULL,
      army_id INTEGER,
      army_name_snapshot TEXT NOT NULL,
      group_id INTEGER,
      group_name_snapshot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released')),
      joined_turn_number INTEGER NOT NULL CHECK (joined_turn_number >= 0),
      released_turn_number INTEGER,
      release_reason TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (battle_id) REFERENCES simulation_battles(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES simulation_war_participants(id) ON DELETE CASCADE,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE SET NULL,
      FOREIGN KEY (group_id) REFERENCES simulation_army_groups(id) ON DELETE SET NULL
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_battle_engagement_stacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      battle_id INTEGER NOT NULL,
      engagement_id INTEGER NOT NULL,
      stack_id INTEGER,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      attack REAL NOT NULL,
      defense REAL NOT NULL,
      health REAL NOT NULL,
      initial_quantity INTEGER NOT NULL CHECK (initial_quantity >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (battle_id) REFERENCES simulation_battles(id) ON DELETE CASCADE,
      FOREIGN KEY (engagement_id) REFERENCES simulation_battle_engagements(id) ON DELETE CASCADE,
      FOREIGN KEY (stack_id) REFERENCES simulation_army_weapon_stacks(id) ON DELETE SET NULL
    );
  `);

  const engagementColumns = await all('PRAGMA table_info(simulation_battle_engagements);');

  if (!engagementColumns.some((column) => column.name === 'release_reason')) {
    await run('ALTER TABLE simulation_battle_engagements ADD COLUMN release_reason TEXT;');
  }

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_battle_engagement_active_group
    ON simulation_battle_engagements(group_id)
    WHERE group_id IS NOT NULL AND status = 'active';
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_battle_engagements_battle
    ON simulation_battle_engagements(battle_id, side, status, id);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_battle_engagement_stacks_engagement
    ON simulation_battle_engagement_stacks(engagement_id, id);
  `);
}

export { ensureBattleEngagementSchema };
