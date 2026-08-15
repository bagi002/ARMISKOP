import { ensureBattleTerritorialColumns } from './battleTerritorialSchema.js';

async function ensureBattleTable(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_battles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      attacker_participant_id INTEGER NOT NULL,
      defender_participant_id INTEGER NOT NULL,
      attacker_side TEXT NOT NULL CHECK (attacker_side IN ('A', 'B')),
      attacker_state_id INTEGER,
      defender_state_id INTEGER,
      attacker_state_name TEXT NOT NULL,
      defender_state_name TEXT NOT NULL,
      attacker_territorial_state_name TEXT,
      defender_territorial_state_name TEXT,
      target_territory INTEGER NOT NULL CHECK (target_territory > 0),
      backline_territory INTEGER NOT NULL CHECK (backline_territory > 0),
      front_position INTEGER NOT NULL DEFAULT 0,
      rounds_played INTEGER NOT NULL DEFAULT 0 CHECK (rounds_played >= 0),
      created_turn_number INTEGER NOT NULL CHECK (created_turn_number >= 0),
      created_year INTEGER NOT NULL,
      created_month INTEGER NOT NULL CHECK (created_month BETWEEN 1 AND 12),
      end_turn_number INTEGER,
      end_year INTEGER,
      end_month INTEGER,
      completion_reason TEXT,
      outcome TEXT,
      territory_transfer INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE,
      FOREIGN KEY (attacker_participant_id) REFERENCES simulation_war_participants(id) ON DELETE CASCADE,
      FOREIGN KEY (defender_participant_id) REFERENCES simulation_war_participants(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_battles_war
    ON simulation_battles(war_id, status, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_battles_active
    ON simulation_battles(simulation_id, status, id);
  `);
}

async function ensureEngagementTables(run) {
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

async function ensureRoundTables(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_battle_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      battle_id INTEGER NOT NULL,
      round_number INTEGER NOT NULL CHECK (round_number > 0),
      resolved_turn_number INTEGER NOT NULL CHECK (resolved_turn_number >= 0),
      resolved_year INTEGER NOT NULL,
      resolved_month INTEGER NOT NULL CHECK (resolved_month BETWEEN 1 AND 12),
      attacker_air_points REAL NOT NULL DEFAULT 0,
      attacker_ground_points REAL NOT NULL DEFAULT 0,
      defender_air_points REAL NOT NULL DEFAULT 0,
      defender_ground_points REAL NOT NULL DEFAULT 0,
      attacker_air_spent REAL NOT NULL DEFAULT 0,
      attacker_ground_spent REAL NOT NULL DEFAULT 0,
      defender_air_spent REAL NOT NULL DEFAULT 0,
      defender_ground_spent REAL NOT NULL DEFAULT 0,
      relative_advantage REAL NOT NULL DEFAULT 0,
      front_shift INTEGER NOT NULL DEFAULT 0,
      front_position_before INTEGER NOT NULL DEFAULT 0,
      front_position_after INTEGER NOT NULL DEFAULT 0,
      attacker_category_totals TEXT NOT NULL DEFAULT '{}',
      defender_category_totals TEXT NOT NULL DEFAULT '{}',
      destruction_log TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (battle_id) REFERENCES simulation_battles(id) ON DELETE CASCADE,
      UNIQUE (battle_id, resolved_turn_number)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_battle_casualties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      battle_id INTEGER NOT NULL,
      round_id INTEGER NOT NULL,
      resolved_turn_number INTEGER NOT NULL CHECK (resolved_turn_number >= 0),
      side TEXT NOT NULL CHECK (side IN ('attacker', 'defender')),
      war_side TEXT NOT NULL CHECK (war_side IN ('A', 'B')),
      participant_id INTEGER NOT NULL,
      state_id INTEGER,
      state_name_snapshot TEXT NOT NULL,
      army_id INTEGER,
      army_name_snapshot TEXT NOT NULL,
      group_id INTEGER,
      group_name_snapshot TEXT NOT NULL,
      stack_id INTEGER,
      weapon_name TEXT NOT NULL,
      category TEXT NOT NULL,
      lost_quantity INTEGER NOT NULL CHECK (lost_quantity > 0),
      unit_health REAL NOT NULL,
      unit_points REAL NOT NULL,
      points_lost REAL NOT NULL,
      domain TEXT NOT NULL CHECK (domain IN ('air', 'ground')),
      destruction_order INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (battle_id) REFERENCES simulation_battles(id) ON DELETE CASCADE,
      FOREIGN KEY (round_id) REFERENCES simulation_battle_rounds(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_battle_rounds_battle
    ON simulation_battle_rounds(battle_id, round_number);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_battle_casualties_battle
    ON simulation_battle_casualties(battle_id, round_id, side, id);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_battle_casualties_participant
    ON simulation_battle_casualties(participant_id, category);
  `);
}

async function ensureBattleSchema(run, all) {
  await ensureBattleTable(run);
  await ensureBattleTerritorialColumns(run, all);
  await ensureEngagementTables(run);
  await ensureRoundTables(run);
}

export { ensureBattleSchema };
