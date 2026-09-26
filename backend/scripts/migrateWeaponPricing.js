import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateWeaponPricing } from './weaponPricingMigration/runMigration.js';

const defaultPath = fileURLToPath(new URL('../data/armiskop.sqlite', import.meta.url));
const databasePath = process.env.ARMISKOP_DB_PATH ? path.resolve(process.env.ARMISKOP_DB_PATH) : defaultPath;
try {
  const result = await migrateWeaponPricing(databasePath, { apply: process.argv.includes('--apply') });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
