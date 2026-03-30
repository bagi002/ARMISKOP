import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';

sqlite3.verbose();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, '../../data/armiskop.sqlite');

const database = new sqlite3.Database(dbPath);

function run(query, params = []) {
  return new Promise((resolve, reject) => {
    database.run(query, params, function onRun(error) {
      if (error) {
        reject(error);
        return;
      }

      resolve({
        lastID: this.lastID,
        changes: this.changes
      });
    });
  });
}

function all(query, params = []) {
  return new Promise((resolve, reject) => {
    database.all(query, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows);
    });
  });
}

async function ensureSimulationStateSchema() {
  const stateColumns = await all('PRAGMA table_info(simulation_states);');
  const hasConfederationFlag = stateColumns.some((column) => column.name === 'is_confederation');

  if (!hasConfederationFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_confederation INTEGER NOT NULL DEFAULT 0;
    `);
  }
}

async function ensureConfederationMembershipSchema() {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_confederation_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      confederation_state_id INTEGER NOT NULL,
      member_state_id INTEGER NOT NULL,
      contribution_percent REAL NOT NULL CHECK (contribution_percent >= 0 AND contribution_percent <= 100),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (confederation_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      UNIQUE (confederation_state_id, member_state_id),
      UNIQUE (member_state_id)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_confederation_members_simulation
    ON simulation_confederation_members(simulation_id, confederation_state_id);
  `);
}

async function initializeDatabase() {
  await run('PRAGMA foreign_keys = ON;');

  await run(`
    CREATE TABLE IF NOT EXISTS simulations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      start_year INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS simulation_states (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      starting_budget REAL NOT NULL,
      territories INTEGER NOT NULL,
      is_confederation INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  await ensureSimulationStateSchema();
  await ensureConfederationMembershipSchema();
}

export { all, initializeDatabase, run };
