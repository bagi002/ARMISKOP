import { ensureBattleSchema } from './battleSchema.js';
import { ensurePeaceAgreementSchema } from './peaceAgreementSchema.js';

async function ensureWarTables(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_wars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      side_a_name TEXT NOT NULL,
      side_b_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      start_turn_number INTEGER NOT NULL CHECK (start_turn_number >= 0),
      start_year INTEGER NOT NULL,
      start_month INTEGER NOT NULL CHECK (start_month BETWEEN 1 AND 12),
      end_turn_number INTEGER,
      end_year INTEGER,
      end_month INTEGER,
      completion_reason TEXT,
      last_battle_turn_number INTEGER,
      version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_war_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      state_id INTEGER,
      state_name_snapshot TEXT NOT NULL,
      participant_type TEXT NOT NULL CHECK (participant_type IN ('state', 'confederation', 'alliance')),
      side TEXT NOT NULL CHECK (side IN ('A', 'B')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exited')),
      joined_turn_number INTEGER NOT NULL CHECK (joined_turn_number >= 0),
      joined_year INTEGER NOT NULL,
      joined_month INTEGER NOT NULL CHECK (joined_month BETWEEN 1 AND 12),
      exited_turn_number INTEGER,
      exited_year INTEGER,
      exited_month INTEGER,
      exit_reason TEXT,
      peace_agreement_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (war_id) REFERENCES simulation_wars(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE SET NULL
    );
  `);
}

async function ensureWarColumns(run, all) {
  const warColumns = await all('PRAGMA table_info(simulation_wars);');

  if (!warColumns.some((column) => column.name === 'last_battle_turn_number')) {
    await run('ALTER TABLE simulation_wars ADD COLUMN last_battle_turn_number INTEGER;');
  }

  const participantColumns = await all('PRAGMA table_info(simulation_war_participants);');

  if (!participantColumns.some((column) => column.name === 'exit_reason')) {
    await run('ALTER TABLE simulation_war_participants ADD COLUMN exit_reason TEXT;');
  }

  if (!participantColumns.some((column) => column.name === 'peace_agreement_id')) {
    await run('ALTER TABLE simulation_war_participants ADD COLUMN peace_agreement_id INTEGER;');
  }
}

async function ensureWarIndexes(run) {
  await run(`
    CREATE INDEX IF NOT EXISTS idx_simulation_wars_status
    ON simulation_wars(simulation_id, status, start_turn_number DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_war_participants_war_side
    ON simulation_war_participants(war_id, side, status);
  `);

  await run(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_war_active_participant
    ON simulation_war_participants(war_id, state_id)
    WHERE state_id IS NOT NULL AND status = 'active';
  `);
}

async function ensureWarSchema(run, all) {
  await ensureWarTables(run);
  await ensureWarColumns(run, all);
  await ensureWarIndexes(run);
  await ensurePeaceAgreementSchema(run, all);
  await ensureBattleSchema(run, all);
}

export { ensureWarSchema };
