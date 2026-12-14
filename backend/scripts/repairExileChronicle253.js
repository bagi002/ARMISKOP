import { all, run } from '../src/config/databaseConnection.js';
import { buildChronicleEdition } from '../src/chronicle/chronicleEditionPolicy.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION = 253;
const TURN = 111;
const FALSE_EVENT = 'government_exile:1155:111';

async function rebuildEdition() {
  const [current, previous] = await all(
    `SELECT * FROM simulation_chronicle_editions WHERE simulation_id = ? AND turn_number <= ?
     ORDER BY turn_number DESC LIMIT 2;`, [SIMULATION, TURN]
  );
  if (current?.turn_number !== TURN) throw new Error('Nedostaje izdanje sa poteza 111.');
  const rows = await all(
    `SELECT event_key, type, category, importance, payload FROM simulation_chronicle_events
     WHERE simulation_id = ? AND turn_number = ?;`, [SIMULATION, TURN]
  );
  const falseEvent = rows.find((row) => row.event_key === FALSE_EVENT);
  if (!falseEvent) return false;
  const snapshot = JSON.parse(current.snapshot);
  if (!snapshot.states?.[1155]?.isConfederation) throw new Error('Snimak ne potvrđuje status SFRJ.');
  const edition = buildChronicleEdition({
    simulationId: SIMULATION,
    turn: { turnNumber: TURN, year: current.year, month: current.month },
    events: rows.filter((row) => row !== falseEvent).map((row) => ({
      key: row.event_key, type: row.type, category: row.category,
      importance: row.importance, payload: JSON.parse(row.payload)
    })),
    previousSnapshot: previous ? JSON.parse(previous.snapshot) : null,
    snapshot
  });
  await run('DELETE FROM simulation_chronicle_events WHERE simulation_id = ? AND event_key = ?;', [SIMULATION, FALSE_EVENT]);
  await run(
    'UPDATE simulation_chronicle_editions SET headline = ?, content = ?, stats = ? WHERE id = ?;',
    [edition.headline, JSON.stringify(edition), JSON.stringify(edition.stats), current.id]
  );
  return true;
}

async function main() {
  await run('PRAGMA busy_timeout = 5000;');
  if (!process.argv.includes('--apply')) {
    console.log('Izdanje 111 simulacije 253: uklanjanje pogrešne vijesti o egzilu SFRJ.');
    return;
  }
  console.log(`Kopija baze: ${await backupDatabase('egzil-126-253')}`);
  await run('BEGIN IMMEDIATE;');
  try {
    const corrected = await rebuildEdition();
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
