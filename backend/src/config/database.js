import { ensureWeaponPricingSchema } from './schemas/weaponPricingSchema.js';
import { ensureMapSchema } from './schemas/mapSchema.js';
import { ensureArmyMovementSchema } from './schemas/armyMovementSchema.js';
import { ensureContactBattleSchema } from './schemas/contactBattleSchema.js';
import { ensureEconomySchema } from './schemas/economySchema.js';
import { ensureStatisticsSchema } from './schemas/statisticsSchema.js';
import { ensureAiPhasesSchema } from './schemas/aiPhasesSchema.js';
import { ensureAlliedDeploymentSchema } from './schemas/alliedDeploymentSchema.js';
import { ensureDemandRuleSchema } from './schemas/demandRuleSchema.js';
import { ensureTurnReportSchema } from './schemas/turnReportSchema.js';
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
import { ensureEmbassySchema } from './schemas/embassySchema.js';
import { ensureKinSupportSchema } from './schemas/kinSupportSchema.js';
import { ensureGuerrillaSchema } from './schemas/guerrillaSchema.js';
import { ensureNationalityModelSchema } from './schemas/nationalityModelSchema.js';
import { migrateNationalityModel } from './schemas/nationalityModelMigration.js';
import { ensureStateSystemsSchema } from './schemas/stateSystemsSchema.js';
import { all, dbPath, getDatabasePath, run, runTrial } from './databaseConnection.js';
import { ensureSimulationStateSchema, ensureSimulationTimelineSchema } from './databaseCoreSchema.js';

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
  await ensureConfederationMembershipSchema(run, all);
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
  // Posljednje: dopunjava tabele inzenjera, ustanaka i drzava (REQ-SW-641).
  await ensureNationalityModelSchema(run, all);
  await migrateNationalityModel(run, all, dbPath);
  await ensureKinSupportSchema(run, all);
  await ensureGuerrillaSchema(run, all);
  await ensureEmbassySchema(run);
  await ensureAiPhasesSchema(run, all);
  await ensureAlliedDeploymentSchema(run, all);
  await ensureTurnReportSchema(run);
  await ensureDemandRuleSchema(run);
}

export { all, getDatabasePath, initializeDatabase, run, runTrial };
