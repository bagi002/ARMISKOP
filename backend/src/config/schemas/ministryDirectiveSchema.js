import { migrateLegacyMinistryDirectives } from './mandateLegacyMigration.js';

// Mandati v2 (REQ-SW-374): opcije funkcija, zastavica premijera, istorija izmjena, izvjestaji i odluke na cekanju.
async function ensureMandateTables(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_mandates (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      army_id INTEGER,
      option_key TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0,
      params_json TEXT NOT NULL DEFAULT '{}',
      updated_turn INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (state_id, post, option_key),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_mandates_option ON simulation_mandates(simulation_id, option_key);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_mandate_posts (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      premier_may_tune INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (state_id, post),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_mandate_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      option_key TEXT,
      turn_number INTEGER NOT NULL,
      actor TEXT NOT NULL,
      player_id INTEGER,
      changes_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_mandate_changes_post ON simulation_mandate_changes(state_id, post, id);');
}

async function ensureMandateRecordTables(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_mandate_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      option_key TEXT NOT NULL,
      turn_number INTEGER NOT NULL,
      holder_engineer_id INTEGER,
      available REAL NOT NULL DEFAULT 0,
      spent REAL NOT NULL DEFAULT 0,
      actions_json TEXT NOT NULL DEFAULT '[]',
      skipped_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_mandate_reports_option ON simulation_mandate_reports(state_id, option_key, turn_number);');
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_mandate_reports_turn ON simulation_mandate_reports(simulation_id, turn_number);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_pending_decisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      post TEXT NOT NULL,
      option_key TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      summary TEXT NOT NULL DEFAULT '',
      created_turn INTEGER NOT NULL,
      expires_turn INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'expired', 'failed')),
      resolved_turn INTEGER,
      result_note TEXT,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_pending_decisions_status ON simulation_pending_decisions(simulation_id, status);');
}

async function ensureMinistryDirectiveSchema(run, all) {
  await ensureMandateTables(run);
  await ensureMandateRecordTables(run);
  await migrateLegacyMinistryDirectives(run, all);
}

export { ensureMinistryDirectiveSchema };
