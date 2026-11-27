import fs from 'node:fs';
import path from 'node:path';
import { getDatabasePath, run } from '../../src/config/databaseConnection.js';

// Dosljedna kopija baze prije upisa (REQ-SW-712): VACUUM INTO ukljucuje i stranice iz WAL fajla,
// za razliku od kopiranja samog .sqlite fajla dok server radi.
async function backupDatabase(label) {
  const dir = path.join(path.dirname(getDatabasePath()), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(dir, `armiskop-before-${label}-${stamp}.sqlite`);
  await run('VACUUM INTO ?;', [target]);
  return target;
}

export { backupDatabase };
