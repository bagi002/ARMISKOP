import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import { ensureArmySchema } from './schemas/armySchema.js';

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

async function ensureSimulationTimelineSchema() {
  const simulationColumns = await all('PRAGMA table_info(simulations);');
  const hasCurrentYear = simulationColumns.some((column) => column.name === 'current_year');
  const hasCurrentMonth = simulationColumns.some((column) => column.name === 'current_month');

  if (!hasCurrentYear) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN current_year INTEGER;
    `);
  }

  if (!hasCurrentMonth) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN current_month INTEGER;
    `);
  }

  await run(`
    UPDATE simulations
    SET
      current_year = COALESCE(current_year, start_year),
      current_month = CASE
        WHEN current_month IS NULL OR current_month < 1 OR current_month > 12 THEN 1
        ELSE current_month
      END;
  `);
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

async function ensureMarketWeaponSchema() {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_market_weapons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      attack REAL NOT NULL CHECK (attack > 0),
      defense REAL NOT NULL CHECK (defense > 0),
      health REAL NOT NULL CHECK (health > 0),
      price REAL NOT NULL CHECK (price > 0),
      sold_copies INTEGER NOT NULL DEFAULT 0 CHECK (sold_copies >= 0),
      listed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  const marketWeaponColumns = await all('PRAGMA table_info(simulation_market_weapons);');
  const hasListedAtColumn = marketWeaponColumns.some((column) => column.name === 'listed_at');
  const hasCreatedAtColumn = marketWeaponColumns.some((column) => column.name === 'created_at');
  const hasSoldCopiesColumn = marketWeaponColumns.some((column) => column.name === 'sold_copies');

  if (!hasSoldCopiesColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN sold_copies INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasListedAtColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN listed_at TEXT;
    `);

    if (hasCreatedAtColumn) {
      await run(`
        UPDATE simulation_market_weapons
        SET listed_at = COALESCE(created_at, CURRENT_TIMESTAMP)
        WHERE listed_at IS NULL;
      `);
    } else {
      await run(`
        UPDATE simulation_market_weapons
        SET listed_at = CURRENT_TIMESTAMP
        WHERE listed_at IS NULL;
      `);
    }
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_weapons_simulation
    ON simulation_market_weapons(simulation_id, listed_at DESC, id DESC);
  `);
}

async function initializeDatabase() {
  await run('PRAGMA foreign_keys = ON;');

  await run(`
    CREATE TABLE IF NOT EXISTS simulations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      start_year INTEGER NOT NULL,
      current_year INTEGER,
      current_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await ensureSimulationTimelineSchema();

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
  await ensureMarketWeaponSchema();
  await ensureArmySchema(run, all);
}

export { all, initializeDatabase, run };
