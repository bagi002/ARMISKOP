import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import { ensureWeaponPricingSchema } from './schemas/weaponPricingSchema.js';
import { ensureMapSchema } from './schemas/mapSchema.js';
import { ensureArmyMovementSchema } from './schemas/armyMovementSchema.js';
import { ensureContactBattleSchema } from './schemas/contactBattleSchema.js';
import { ensureEconomySchema } from './schemas/economySchema.js';
import { ensureStatisticsSchema } from './schemas/statisticsSchema.js';
import { ensureConfederationMembershipSchema } from './schemas/confederationSchema.js';
import { ensureArmySchema } from './schemas/armySchema.js';
import {
  ensureMarketBotLearningSchema,
  ensureMarketBotSchema,
  synchronizeMarketBotCatalogNames
} from './schemas/marketBotSchema.js';
import { ensureMarketWeaponSchema } from './schemas/marketWeaponSchema.js';
import { ensureStateBudgetTransferSchema } from './schemas/stateBudgetTransferSchema.js';
import { ensureUnSchema } from './schemas/unSchema.js';
import { ensureUnMeasureSchema } from './schemas/unMeasureSchema.js';
import { ensureUnSupersessionSchema } from './schemas/unSupersessionSchema.js';
import { ensureUnRuleTargetSchema } from './schemas/unRuleTargetSchema.js';
import { ensureWarSchema } from './schemas/warSchema.js';
import { migrateWeaponAging } from './schemas/weaponAgingMigration.js';
import { ensureCompanyCoreSchema } from './schemas/companySchema.js';
import { ensureCompanyAgentSchema } from './schemas/companyAgentSchema.js';
import { ensureProcurementSchema } from './schemas/procurementSchema.js';
import { ensureIndustryStatisticsSchema } from './schemas/industryStatisticsSchema.js';
import { ensureStateSystemsSchema } from './schemas/stateSystemsSchema.js';
sqlite3.verbose();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = process.env.ARMISKOP_DB_PATH
  ? path.resolve(process.env.ARMISKOP_DB_PATH)
  : path.resolve(__dirname, '../../data/armiskop.sqlite');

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
  const hasUnEntityFlag = stateColumns.some((column) => column.name === 'is_un_entity');

  if (!hasConfederationFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_confederation INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasUnEntityFlag) {
    await run(`
      ALTER TABLE simulation_states
      ADD COLUMN is_un_entity INTEGER NOT NULL DEFAULT 0;
    `);
  }
}

async function ensureSimulationTimelineSchema() {
  const simulationColumns = await all('PRAGMA table_info(simulations);');
  const hasCurrentYear = simulationColumns.some((column) => column.name === 'current_year');
  const hasCurrentMonth = simulationColumns.some((column) => column.name === 'current_month');
  const hasTurnNumber = simulationColumns.some((column) => column.name === 'turn_number');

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

  if (!hasTurnNumber) {
    await run(`
      ALTER TABLE simulations
      ADD COLUMN turn_number INTEGER NOT NULL DEFAULT 0;
    `);

    await run(`
      UPDATE simulations
      SET turn_number = MAX(
        0,
        CAST(
          (
            ((COALESCE(current_year, start_year) - start_year) * 12)
            + (COALESCE(current_month, 1) - 1)
          ) / 3 AS INTEGER
        )
      );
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

async function initializeDatabase() {
  await run('PRAGMA foreign_keys = ON;');
  // Brze lokalne upise bez promjene semantike (REQ-SW-562): WAL + NORMAL sync.
  await run('PRAGMA journal_mode = WAL;');
  await run('PRAGMA synchronous = NORMAL;');
  await run('PRAGMA temp_store = MEMORY;');
  await run('PRAGMA busy_timeout = 5000;');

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
      is_un_entity INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  await ensureSimulationStateSchema();
  await ensureConfederationMembershipSchema(run);
  await ensureStateBudgetTransferSchema(run);
  await ensureMarketWeaponSchema(run, all);
  await ensureMarketBotSchema(run, all);
  await ensureMarketBotLearningSchema(run);
  await synchronizeMarketBotCatalogNames(run, all);
  await ensureArmySchema(run, all);
  await ensureWarSchema(run, all);
  await ensureUnSchema(run, all);
  await ensureUnMeasureSchema(run, all);
  await ensureUnSupersessionSchema(run);
  await ensureUnRuleTargetSchema(run, all);
  await ensureWeaponPricingSchema(run);
  await migrateWeaponAging(run, all, dbPath);
  await ensureMapSchema(run, all);
  await ensureArmyMovementSchema(run, all);
  await ensureContactBattleSchema(run, all);
  await ensureEconomySchema(run, all);
  await ensureStatisticsSchema(run, all);
  await ensureCompanyCoreSchema(run, all);
  await ensureCompanyAgentSchema(run);
  await ensureProcurementSchema(run, all);
  await ensureIndustryStatisticsSchema(run);
  await ensureStateSystemsSchema(run, all);
}

function getDatabasePath() {
  return dbPath;
}

export { all, getDatabasePath, initializeDatabase, run };
