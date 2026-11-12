import { all } from '../config/database.js';
import { listEducationTurnsForTurn } from './simulationEducationStatsRepository.js';

const BRAIN_DRAIN_MIN_EMIGRANTS = 2;

function stateRef(id, name) {
  return { id: Number(id), name: name ?? '' };
}

// Najbolji diplomac poteza (najvisi pocetni nivo) sa univerzitetom, gradom i drzavom.
async function findBestGraduateEvent(simulationId, turnNumber) {
  const [row] = await all(
    `SELECT e.id, e.first_name, e.last_name, e.level, e.skill, e.university_name, e.nationality_state_id,
       s.name AS state_name, u.city_id, c.name AS city_name
     FROM simulation_engineers e
     LEFT JOIN simulation_states s ON s.id = e.nationality_state_id
     LEFT JOIN simulation_universities u ON u.id = e.university_id
     LEFT JOIN simulation_cities c ON c.id = u.city_id
     WHERE e.simulation_id = ? AND e.graduated_turn = ?
     ORDER BY e.level DESC, e.id ASC LIMIT 1;`,
    [simulationId, turnNumber]
  );
  if (!row) return [];
  const level = Number(row.level);
  return [{
    key: `engineer_best_graduate:${turnNumber}`,
    type: 'engineer_best_graduate',
    category: 'economy',
    importance: Math.min(60, 20 + level * 4),
    payload: {
      engineer: { id: Number(row.id), name: `${row.first_name} ${row.last_name}`, level, skill: row.skill },
      university: row.university_name,
      city: row.city_id ? { id: Number(row.city_id), name: row.city_name } : null,
      state: stateRef(row.nationality_state_id, row.state_name)
    }
  }];
}

// Univerziteti otvoreni tokom prethodnog poteza, spojeni u jednu vest po drzavi.
async function listUniversityFoundedEvents(simulationId, turnNumber) {
  const rows = await all(
    `SELECT u.id, u.name, u.city_id, c.name AS city_name, c.state_id, s.name AS state_name
     FROM simulation_universities u
     INNER JOIN simulation_cities c ON c.id = u.city_id
     LEFT JOIN simulation_states s ON s.id = c.state_id
     WHERE u.simulation_id = ? AND u.built_turn = ?
     ORDER BY u.id ASC;`,
    [simulationId, turnNumber - 1]
  );
  const byState = new Map();
  rows.forEach((row) => {
    if (!byState.has(row.state_id)) byState.set(row.state_id, { state: stateRef(row.state_id, row.state_name), universities: [] });
    byState.get(row.state_id).universities.push({ id: Number(row.id), name: row.name, city: { id: Number(row.city_id), name: row.city_name } });
  });
  return [...byState.values()].map((payload) => ({
    key: `university_founded:${payload.state.id}:${turnNumber}`,
    type: 'university_founded',
    category: 'economy',
    importance: 55,
    payload
  }));
}

// Odliv mozgova iz zbira obrazovanja po drzavi.
async function listEducationFlowEvents(simulationId, turnNumber, stateNames) {
  const rows = await listEducationTurnsForTurn(simulationId, turnNumber);
  return rows
    .filter((row) => row.emigrants >= BRAIN_DRAIN_MIN_EMIGRANTS)
    .map((row) => ({
      key: `brain_drain:${row.stateId}:${turnNumber}`,
      type: 'brain_drain',
      category: 'economy',
      importance: Math.min(65, 40 + row.emigrants * 3),
      payload: { state: stateRef(row.stateId, stateNames.get(row.stateId)), emigrants: row.emigrants, remaining: row.engineers }
    }));
}

async function listEducationChronicleEvents(simulationId, turnNumber) {
  const states = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  const stateNames = new Map(states.map((row) => [Number(row.id), row.name]));
  return [
    ...(await findBestGraduateEvent(simulationId, turnNumber)),
    ...(await listUniversityFoundedEvents(simulationId, turnNumber)),
    ...(await listEducationFlowEvents(simulationId, turnNumber, stateNames))
  ];
}

export { listEducationChronicleEvents };
