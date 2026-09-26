import fs from 'node:fs/promises';
import path from 'node:path';
import { openMigrationDatabase } from '../weaponHealthMigration/sqliteMigrationDatabase.js';
import { buildRebalancePlan } from './plan.js';
import { protectedSnapshot, verifyRebalance } from './audit.js';

const marker = 'catalog-era-and-offer-bands-v1';
async function migrateMarketBotRebalance(databasePath, { apply = false } = {}) {
  await fs.access(databasePath);
  const db = openMigrationDatabase(databasePath);
  let transaction = false;
  try {
    await db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
    const marked = await db.get("SELECT name FROM sqlite_master WHERE name='market_bot_rebalance_migrations'");
    if (marked && await db.get('SELECT id FROM market_bot_rebalance_migrations WHERE id=?', [marker])) {
      return { alreadyApplied: true };
    }
    if (!apply) return { preview: true, plans: await buildRebalancePlan(db) };
    const backupDirectory = path.join(path.dirname(databasePath), 'backups');
    await fs.mkdir(backupDirectory, { recursive: true });
    const backupPath = path.join(backupDirectory, `market-rebalance-${Date.now()}.sqlite`);
    await db.backup(backupPath);
    await db.exec('BEGIN IMMEDIATE');
    transaction = true;
    await db.exec('CREATE TABLE IF NOT EXISTS market_bot_rebalance_migrations (id TEXT PRIMARY KEY, applied_at TEXT DEFAULT CURRENT_TIMESTAMP)');
    if (await db.get('SELECT id FROM market_bot_rebalance_migrations WHERE id=?', [marker])) {
      await db.exec('ROLLBACK'); transaction = false;
      return { alreadyApplied: true, backupPath };
    }
    const plans = await buildRebalancePlan(db);
    const before = await db.all('SELECT * FROM simulation_market_weapons ORDER BY id');
    const protectedBefore = await protectedSnapshot(db);
    for (const plan of plans) {
      for (const item of plan.withdrawals) {
        await db.run(`UPDATE simulation_market_weapons SET is_withdrawn=1,
          withdrawn_year=?, withdrawn_month=?, withdrawal_reason=? WHERE id=? AND is_withdrawn=0`,
        [plan.year, plan.month, item.reason, item.id]);
      }
      for (const weapon of plan.releases) {
        await db.run(`INSERT INTO simulation_market_weapons
          (simulation_id,name,category,attack,defense,health,price,listing_source,bot_family_key,
          bot_version_index,listed_year,listed_month,sold_copies)
          VALUES (?,?,?,?,?,?,?,'ai_bot',?,?,?,?,0)`,
        [plan.simulationId, weapon.name, weapon.category, weapon.attack, weapon.defense, weapon.health,
          weapon.price, weapon.familyKey, weapon.versionIndex, plan.year, plan.month]);
      }
      await db.run(`UPDATE simulation_market_bot_settings SET generation_sequence=generation_sequence+?,
        last_run_year=?,last_run_month=?,last_release_year=?,last_release_month=?,
        last_added_count=?,last_withdrawn_count=?,updated_at=CURRENT_TIMESTAMP WHERE simulation_id=?`,
      [plan.releases.length, plan.year, plan.month, plan.year, plan.month,
        plan.releases.length, plan.withdrawals.length, plan.simulationId]);
    }
    await verifyRebalance(db, before, plans, protectedBefore);
    await db.run('INSERT INTO market_bot_rebalance_migrations(id) VALUES (?)', [marker]);
    await db.exec('COMMIT'); transaction = false;
    return { applied: true, backupPath, simulations: plans.map((plan) => ({
      simulationId: plan.simulationId, name: plan.name, year: plan.year, month: plan.month,
      added: plan.releases.length, withdrawn: plan.withdrawals.length })) };
  } catch (error) {
    if (transaction) await db.exec('ROLLBACK');
    throw error;
  } finally { await db.close(); }
}
export { migrateMarketBotRebalance };
