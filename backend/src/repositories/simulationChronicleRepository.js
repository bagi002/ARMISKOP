import { all, run } from '../config/database.js';

// Trajni zapis dogadjaja i izdanja hronike (REQ-SW-238, REQ-SW-240).
function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function mapEdition(row) {
  if (!row) return null;
  return {
    turnNumber: Number(row.turn_number),
    year: Number(row.year),
    month: Number(row.month),
    headline: row.headline,
    content: parseJson(row.content, {}),
    stats: parseJson(row.stats, []),
    snapshot: parseJson(row.snapshot, null)
  };
}

// Dogadjaj prijavljen u ranijem izdanju se ignorise (jedinstven kljuc), pa se ne ponavlja.
async function insertChronicleEvents(simulationId, turnNumber, events) {
  for (const event of events) {
    await run(
      `INSERT OR IGNORE INTO simulation_chronicle_events
        (simulation_id, turn_number, event_key, type, category, importance, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [simulationId, turnNumber, event.key, event.type, event.category, event.importance, JSON.stringify(event.payload ?? {})]
    );
  }
}

async function listChronicleEvents(simulationId, turnNumber) {
  const rows = await all(
    `SELECT event_key, type, category, importance, payload FROM simulation_chronicle_events
     WHERE simulation_id = ? AND turn_number = ? ORDER BY importance DESC, event_key ASC;`,
    [simulationId, turnNumber]
  );
  return rows.map((row) => ({
    key: row.event_key,
    type: row.type,
    category: row.category,
    importance: Number(row.importance),
    payload: parseJson(row.payload, {})
  }));
}

// Događaji zadatih vrsta kroz cijelu partiju, najstariji prvi (REQ-SW-1424).
async function listChronicleEventsByType(simulationId, types) {
  const rows = await all(
    `SELECT turn_number, event_key, type, category, importance, payload FROM simulation_chronicle_events
     WHERE simulation_id = ? AND type IN (${types.map(() => '?').join(', ')}) ORDER BY turn_number ASC, importance DESC, event_key ASC;`,
    [simulationId, ...types]
  );
  return rows.map((row) => ({
    turnNumber: Number(row.turn_number), key: row.event_key, type: row.type, category: row.category,
    importance: Number(row.importance), payload: parseJson(row.payload, {})
  }));
}

async function insertChronicleEdition(simulationId, edition, snapshot) {
  await run(
    `INSERT OR IGNORE INTO simulation_chronicle_editions
      (simulation_id, turn_number, year, month, headline, content, stats, snapshot)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, edition.turnNumber, edition.year, edition.month, edition.headline,
      JSON.stringify(edition), JSON.stringify(edition.stats), JSON.stringify(snapshot)]
  );
}

async function findChronicleEdition(simulationId, turnNumber) {
  const [row] = await all(
    'SELECT * FROM simulation_chronicle_editions WHERE simulation_id = ? AND turn_number = ?;',
    [simulationId, turnNumber]
  );
  return mapEdition(row);
}

async function findPreviousChronicleSnapshot(simulationId, turnNumber) {
  const [row] = await all(
    `SELECT snapshot FROM simulation_chronicle_editions
     WHERE simulation_id = ? AND turn_number < ? ORDER BY turn_number DESC LIMIT 1;`,
    [simulationId, turnNumber]
  );
  return row ? parseJson(row.snapshot, null) : null;
}

async function listChronicleEditions(simulationId) {
  const rows = await all(
    `SELECT turn_number, year, month, headline, content, stats FROM simulation_chronicle_editions
     WHERE simulation_id = ? ORDER BY turn_number DESC;`,
    [simulationId]
  );
  return rows.map(mapEdition);
}

async function listChronicleEventHistory(simulationId, fromTurn, toTurn) {
  const rows = await all(
    `SELECT turn_number, type, payload FROM simulation_chronicle_events
     WHERE simulation_id = ? AND turn_number >= ? AND turn_number <= ?;`,
    [simulationId, fromTurn, toTurn]
  );
  return rows.map((row) => ({ turnNumber: Number(row.turn_number), type: row.type, payload: parseJson(row.payload, {}) }));
}

export {
  findChronicleEdition,
  findPreviousChronicleSnapshot,
  insertChronicleEdition,
  insertChronicleEvents,
  listChronicleEditions,
  listChronicleEventHistory,
  listChronicleEvents,
  listChronicleEventsByType
};
