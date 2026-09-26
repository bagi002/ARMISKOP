import fs from 'node:fs/promises';
import path from 'node:path';
import { openMigrationDatabase } from '../weaponHealthMigration/sqliteMigrationDatabase.js';
import { ensureWeaponPricingSchema, PRICED_WEAPON_TABLES } from '../../src/config/schemas/weaponPricingSchema.js';
import { weaponPriceSql } from '../../src/models/weaponPricingPolicy.js';
import { inspectPrices, protectedDataDigest, refreshCachedMetrics, verifyPricingMigration } from './verification.js';

const MIGRATION_ID = 'weapon-derived-pricing-v1';

async function findMarker(database) {
  const exists = await database.get("SELECT name FROM sqlite_master WHERE type='table' AND name='armiskop_data_migrations';");
  return exists ? database.get('SELECT * FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]) : null;
}

async function migrateWeaponPricing(databasePath, { apply = false } = {}) {
  await fs.access(databasePath);
  const database = openMigrationDatabase(databasePath);
  let transactionOpen = false;
  try {
    await database.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 15000;');
    const marker = await findMarker(database);
    if (marker) return { status: 'already_applied', details: JSON.parse(marker.details) };
    const preview = await inspectPrices(database);
    if (!apply) return { status: 'preview', databasePath, prices: preview };

    const backupDirectory = path.join(path.dirname(databasePath), 'backups');
    await fs.mkdir(backupDirectory, { recursive: true });
    const backupPath = path.join(backupDirectory, `before-weapon-pricing-${Date.now()}.sqlite`);
    await database.backup(backupPath);
    if (!(await fs.stat(backupPath)).size) throw new Error('Backup baze je prazan.');
    await database.exec('BEGIN IMMEDIATE;');
    transactionOpen = true;
    const concurrentMarker = await findMarker(database);
    if (concurrentMarker) {
      await database.exec('ROLLBACK;');
      transactionOpen = false;
      return { status: 'already_applied', details: JSON.parse(concurrentMarker.details) };
    }
    const digest = await protectedDataDigest(database);
    const pricesBefore = await inspectPrices(database);
    await ensureWeaponPricingSchema(database.run);
    for (const table of PRICED_WEAPON_TABLES) {
      await database.run(`UPDATE ${table} SET price = ${weaponPriceSql()};`);
    }
    await refreshCachedMetrics(database);
    const pricesAfter = await verifyPricingMigration(database, digest);
    const details = { backupPath, pricesBefore, pricesAfter, protectedDataDigest: digest };
    await database.run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
      id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
    );`);
    await database.run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [MIGRATION_ID, JSON.stringify(details)]);
    await database.exec('COMMIT;');
    transactionOpen = false;
    return { status: 'applied', databasePath, ...details };
  } catch (error) {
    if (transactionOpen) await database.exec('ROLLBACK;').catch(() => {});
    throw error;
  } finally {
    await database.close();
  }
}

export { migrateWeaponPricing };
