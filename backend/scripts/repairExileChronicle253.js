import { run } from '../src/config/databaseConnection.js';
import { rebuildStoredEdition } from './liveCities/rebuildStoredEdition.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION = 253;
const TURN = 111;
const FALSE_EVENT = 'government_exile:1155:111';

async function main() {
  await run('PRAGMA busy_timeout = 5000;');
  if (!process.argv.includes('--apply')) {
    console.log('Izdanje 111 simulacije 253: uklanjanje pogrešne vijesti o egzilu SFRJ.');
    return;
  }
  console.log(`Kopija baze: ${await backupDatabase('egzil-126-253')}`);
  await run('BEGIN IMMEDIATE;');
  try {
    const corrected = await rebuildStoredEdition(SIMULATION, TURN, FALSE_EVENT, (snapshot) => {
      if (!snapshot.states?.[1155]?.isConfederation) throw new Error('Snimak ne potvrđuje status SFRJ.');
    });
    await run('COMMIT;');
    console.log(corrected ? 'Izdanje je ispravljeno.' : 'Vijest je već uklonjena.');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
