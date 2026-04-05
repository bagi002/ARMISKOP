import { ensureUnSeedData } from './unSchemaSeed.js';
import { ensureUnTables } from './unSchemaTables.js';

async function ensureUnSchema(run, all) {
  await ensureUnTables(run, all);
  await ensureUnSeedData(run, all);
}

export { ensureUnSchema };
