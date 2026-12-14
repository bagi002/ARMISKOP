import { all, run } from '../../src/config/databaseConnection.js';
import { buildChronicleEdition } from '../../src/chronicle/chronicleEditionPolicy.js';

async function rebuildStoredEdition(simulationId, turnNumber, eventKey, updateSnapshot) {
  const [current, previous] = await all(
    `SELECT * FROM simulation_chronicle_editions WHERE simulation_id = ? AND turn_number <= ?
     ORDER BY turn_number DESC LIMIT 2;`, [simulationId, turnNumber]
  );
  if (current?.turn_number !== turnNumber) throw new Error('Nedostaje izdanje Hronike.');
  const rows = await all(
    `SELECT event_key, type, category, importance, payload FROM simulation_chronicle_events
     WHERE simulation_id = ? AND turn_number = ?;`, [simulationId, turnNumber]
  );
  const falseEvent = rows.find((row) => row.event_key === eventKey);
  if (!falseEvent) return false;
  const snapshot = JSON.parse(current.snapshot);
  updateSnapshot(snapshot);
  const edition = buildChronicleEdition({
    simulationId,
    turn: { turnNumber, year: current.year, month: current.month },
    events: rows.filter((row) => row !== falseEvent).map((row) => ({
      key: row.event_key, type: row.type, category: row.category,
      importance: row.importance, payload: JSON.parse(row.payload)
    })),
    previousSnapshot: previous ? JSON.parse(previous.snapshot) : null,
    snapshot
  });
  await run('DELETE FROM simulation_chronicle_events WHERE simulation_id = ? AND event_key = ?;', [simulationId, eventKey]);
  await run(
    'UPDATE simulation_chronicle_editions SET headline = ?, content = ?, stats = ?, snapshot = ? WHERE id = ?;',
    [edition.headline, JSON.stringify(edition), JSON.stringify(edition.stats), JSON.stringify(snapshot), current.id]
  );
  return true;
}

export { rebuildStoredEdition };
