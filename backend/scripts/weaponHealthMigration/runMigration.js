import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyMutations } from './mutations.js';
import { findAppliedMigration, runPreflight } from './preflight.js';
import { createTimestampedBackup, openMigrationDatabase } from './sqliteMigrationDatabase.js';
import { verifyDatabase } from './verification.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const defaultDatabasePath = path.resolve(scriptDirectory, '../../data/armiskop.sqlite');

function resolveDatabasePath() {
  return process.env.ARMISKOP_DB_PATH
    ? path.resolve(process.env.ARMISKOP_DB_PATH)
    : defaultDatabasePath;
}

async function runWeaponHealthAndBattleResetMigration() {
  const databasePath = resolveDatabasePath();
  const database = openMigrationDatabase(databasePath);
  let transactionOpen = false;

  try {
    await database.exec('PRAGMA busy_timeout = 15000; PRAGMA foreign_keys = ON;');
    const preflight = await runPreflight(database);

    if (preflight.appliedMigration) {
      return {
        status: 'already_applied',
        databasePath,
        appliedAt: preflight.appliedMigration.applied_at,
        details: JSON.parse(preflight.appliedMigration.details)
      };
    }

    const backupPath = await createTimestampedBackup(database, databasePath);
    await database.exec('BEGIN IMMEDIATE TRANSACTION;');
    transactionOpen = true;
    await database.exec(`
      CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
        id TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        details TEXT NOT NULL
      );
    `);

    const concurrentMarker = await findAppliedMigration(database);

    if (concurrentMarker) {
      await database.exec('ROLLBACK;');
      transactionOpen = false;
      return {
        status: 'already_applied',
        databasePath,
        backupPath,
        appliedAt: concurrentMarker.applied_at,
        details: JSON.parse(concurrentMarker.details)
      };
    }

    const mutation = await applyMutations(database);
    const verification = await verifyDatabase(database, preflight.baseline);
    await database.exec('COMMIT;');
    transactionOpen = false;

    return {
      status: 'applied',
      databasePath,
      backupPath,
      mutation,
      verification: {
        armyRows: Number(verification.totals.army.row_count),
        armyQuantity: Number(verification.totals.army.quantity),
        armyWeightedHealth: Number(verification.totals.army.weighted_health),
        marketRows: Number(verification.totals.market.row_count),
        marketHealth: Number(verification.totals.market.health),
        restoredRows: Number(verification.totals.restored.row_count),
        restoredQuantity: Number(verification.totals.restored.quantity)
      }
    };
  } catch (error) {
    if (transactionOpen) {
      await database.exec('ROLLBACK;').catch(() => {});
    }

    throw error;
  } finally {
    await database.close();
  }
}

export { runWeaponHealthAndBattleResetMigration };
