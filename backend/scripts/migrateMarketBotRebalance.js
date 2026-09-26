import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrateMarketBotRebalance } from './marketBotRebalance/run.js';
const databasePath = process.env.ARMISKOP_DB_PATH
  ? path.resolve(process.env.ARMISKOP_DB_PATH)
  : fileURLToPath(new URL('../data/armiskop.sqlite', import.meta.url));
try {
  console.log(JSON.stringify(await migrateMarketBotRebalance(databasePath,
    { apply: process.argv.includes('--apply') }), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
