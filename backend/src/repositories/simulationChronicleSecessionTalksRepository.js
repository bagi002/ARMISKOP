import { all } from '../config/database.js';

// Javna vijest o razgovorima republika (i stranih drzava) oko izlaska iz KF (Issue #374, REQ-SW-892).
// Vijest nastaje samo pri prvom kontaktu para i ne govori da li je dogovor sklopljen, pa se ishod ne vidi.
const TALKS_KINDS = Object.freeze(['secession_coordination', 'secession_foreign_lobby']);
const TALKS_IMPORTANCE = 30;

async function listSecessionTalksChronicleEvents(simulationId, turnNumber) {
  const marks = TALKS_KINDS.map(() => '?').join(', ');
  const rows = await all(
    `SELECT e.id, e.state_a_id, e.state_b_id, a.name AS state_a_name, b.name AS state_b_name
     FROM simulation_relation_events e
     INNER JOIN simulation_states a ON a.id = e.state_a_id
     INNER JOIN simulation_states b ON b.id = e.state_b_id
     WHERE e.simulation_id = ? AND e.turn_number >= ? AND e.kind IN (${marks})
       AND NOT EXISTS (
         SELECT 1 FROM simulation_relation_events earlier
         WHERE earlier.simulation_id = e.simulation_id AND earlier.id < e.id AND earlier.kind IN (${marks})
           AND ((earlier.state_a_id = e.state_a_id AND earlier.state_b_id = e.state_b_id)
             OR (earlier.state_a_id = e.state_b_id AND earlier.state_b_id = e.state_a_id)))
     ORDER BY e.id;`,
    [simulationId, Math.max(0, turnNumber - 1), ...TALKS_KINDS, ...TALKS_KINDS]
  );
  return rows.map((row) => ({
    key: `secession_talks:${row.id}`,
    type: 'diplo_secession_talks',
    category: 'politics',
    importance: TALKS_IMPORTANCE,
    payload: {
      first: { id: Number(row.state_a_id), name: row.state_a_name },
      second: { id: Number(row.state_b_id), name: row.state_b_name },
      note: ''
    }
  }));
}

export { listSecessionTalksChronicleEvents };
