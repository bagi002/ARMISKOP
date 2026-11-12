import { all } from '../config/database.js';
import { listUnChronicleEvents } from './simulationChronicleUnEventsRepository.js';

// Ustanci i UN dogadjaji za hroniku (REQ-SW-238, REQ-SW-272).
async function listUprisingEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT u.id, u.state_id, u.target_state_id, u.cell_count, s.name AS state_name, t.name AS target_name
     FROM simulation_uprisings u
     LEFT JOIN simulation_states s ON s.id = u.state_id
     LEFT JOIN simulation_states t ON t.id = u.target_state_id
     WHERE u.simulation_id = ? AND u.turn_number >= ?;`,
    [simulationId, fromTurn]
  );
  return rows.map((row) => ({
    key: `uprising:${row.id}`,
    type: 'uprising',
    category: 'politics',
    importance: 75,
    payload: {
      state: { id: row.state_id, name: row.state_name ?? 'Vlada u egzilu' },
      target: { id: row.target_state_id, name: row.target_name ?? 'okupator' },
      cells: Number(row.cell_count ?? 0)
    }
  }));
}

// Pocetak perioda = godina x 12 + mesec prethodnog poteza; dogadjaji sa datumom u periodu ulaze u izdanje.
async function listPoliticsChronicleEvents(simulationId, turn) {
  const fromTurn = Math.max(0, turn.turnNumber - 1);
  const previousMonthIndex = turn.year * 12 + turn.month - 3;
  return [
    ...(await listUprisingEvents(simulationId, fromTurn)),
    ...(await listUnChronicleEvents(simulationId, previousMonthIndex))
  ];
}

export { listPoliticsChronicleEvents };
