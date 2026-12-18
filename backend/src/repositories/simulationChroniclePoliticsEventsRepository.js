import { all } from '../config/database.js';
import { listUprisingCities } from './simulationChronicleWarContextRepository.js';
import { listUnChronicleEvents } from './simulationChronicleUnEventsRepository.js';
import { listStateNameChanges } from './stateNames/stateNameScheduleRepository.js';

// Ustanci i UN dogadjaji za hroniku (REQ-SW-238, REQ-SW-272).
async function listUprisingEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT u.id, u.state_id, u.target_state_id, u.cell_count, u.city_ids, u.war_id, w.name AS war_name, s.name AS state_name, t.name AS target_name
     FROM simulation_uprisings u
     LEFT JOIN simulation_states s ON s.id = u.state_id
     LEFT JOIN simulation_states t ON t.id = u.target_state_id
     LEFT JOIN simulation_wars w ON w.id = u.war_id
     WHERE u.simulation_id = ? AND u.turn_number >= ?;`,
    [simulationId, fromTurn]
  );
  const cities = await listUprisingCities(rows);
  return rows.map((row) => ({
    key: `uprising:${row.id}`,
    type: 'uprising',
    category: 'politics',
    importance: 75,
    payload: {
      state: { id: row.state_id, name: row.state_name ?? 'Vlada u egzilu' },
      target: { id: row.target_state_id, name: row.target_name ?? 'okupator' },
      cells: Number(row.cell_count ?? 0),
      cities: cities.get(Number(row.id)) ?? [],
      warName: row.war_name ?? null
    }
  }));
}

// Ujedinjenje u potezu ide u izdanje tog poteza, a rucno prihvaceno izmedju poteza u sledece (REQ-SW-643);
// kljuc po ID-ju sprjecava da ista vijest izadje dvaput.
async function listUnificationEvents(simulationId, fromTurn) {
  const rows = await all(
    "SELECT * FROM simulation_unifications WHERE simulation_id = ? AND status = 'accepted' AND resolved_turn >= ?;",
    [simulationId, fromTurn]
  );
  return rows.map((row) => ({
    key: `unification:${row.id}`,
    type: 'state_unification',
    category: 'politics',
    importance: 90,
    payload: { state: { id: row.host_state_id, name: row.host_name }, absorbedName: row.absorbed_name }
  }));
}

// Istorijska promjena imena drzave (REQ-SW-709).
async function listStateRenameEvents(simulationId, fromTurn) {
  return (await listStateNameChanges(simulationId, fromTurn)).map((row) => ({
    key: `state_renamed:${row.id}`,
    type: 'state_renamed',
    category: 'politics',
    importance: 60,
    payload: {
      state: { id: Number(row.state_id), name: row.new_name },
      oldName: row.old_name,
      oldArmyName: row.old_army_name,
      newArmyName: row.new_army_name,
      note: row.note
    }
  }));
}

// Glasanje clanica o odgovoru na nezavisnost (REQ-SW-802): vijest u potezu odgovora konfederacije.
async function listIndependenceVoteEvents(simulationId, fromTurn) {
  const rows = await all(
    `SELECT c.id, c.republic_state_id, c.confederation_state_id, c.vote_summary, r.name AS republic_name, k.name AS confederation_name
     FROM simulation_independence_crises c
     LEFT JOIN simulation_states r ON r.id = c.republic_state_id
     LEFT JOIN simulation_states k ON k.id = c.confederation_state_id
     WHERE c.simulation_id = ? AND c.vote_summary IS NOT NULL AND c.response_turn >= ?;`,
    [simulationId, fromTurn]
  );
  return rows.flatMap((row) => {
    let vote;
    try {
      vote = JSON.parse(row.vote_summary);
    } catch {
      return [];
    }
    return [{
      key: `independence_vote:${row.id}`,
      type: 'independence_vote',
      category: 'politics',
      importance: 70,
      payload: {
        state: { id: Number(row.republic_state_id), name: row.republic_name ?? 'Republika' },
        confederation: { id: Number(row.confederation_state_id), name: row.confederation_name ?? 'Konfederacija' },
        vote
      }
    }];
  });
}

// Pocetak perioda = godina x 12 + mesec prethodnog poteza; dogadjaji sa datumom u periodu ulaze u izdanje.
async function listPoliticsChronicleEvents(simulationId, turn) {
  const fromTurn = Math.max(0, turn.turnNumber - 1);
  const previousMonthIndex = turn.year * 12 + turn.month - 3;
  return [
    ...(await listUnificationEvents(simulationId, fromTurn)),
    ...(await listUprisingEvents(simulationId, fromTurn)),
    ...(await listIndependenceVoteEvents(simulationId, fromTurn)),
    ...(await listStateRenameEvents(simulationId, fromTurn)),
    ...(await listUnChronicleEvents(simulationId, previousMonthIndex))
  ];
}

export { listPoliticsChronicleEvents };
