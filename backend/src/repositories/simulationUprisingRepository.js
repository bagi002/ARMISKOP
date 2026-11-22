import { all, run } from '../config/database.js';
import { parseJson } from '../models/simulationMapModel.js';
import { saveMapOwnership } from './simulationMapRepository.js';

async function listUprisingStates(simulationId) {
  const rows = await all(
    'SELECT id, name, color, is_confederation, is_un_entity FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL ORDER BY name ASC;',
    [simulationId]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    color: row.color ?? null,
    isConfederation: Number(row.is_confederation) === 1,
    isUnEntity: Number(row.is_un_entity) === 1
  }));
}

async function isStateInActiveWar(simulationId, stateId) {
  const [row] = await all(
    `SELECT p.id FROM simulation_war_participants p INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id = ? LIMIT 1;`,
    [simulationId, stateId]
  );
  return Boolean(row);
}

// Celije prelaze u stvarno drzanje ustanika (officials ostaju cilju), km2 prate celije kao pri bitki.
async function applyUprisingTerritory(map, locals, { stateId, targetStateId }) {
  locals.forEach((local) => {
    map.holders[local] = stateId;
  });
  await saveMapOwnership(map);
  const km2 = locals.length * map.cellKm2;
  await run('UPDATE simulation_states SET territories = MAX(0, territories - ?) WHERE id = ?;', [km2, targetStateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [km2, stateId]);
  return km2;
}

async function insertUprising(simulationId, values) {
  const result = await run(
    `INSERT INTO simulation_uprisings (simulation_id, state_id, target_state_id, nationality_state_id, nationality_id, war_id, turn_number, city_ids, cell_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, values.stateId, values.targetStateId, values.stateId, values.nationalityId, values.warId, values.turnNumber,
      JSON.stringify(values.cityIds), values.cellCount]
  );
  return Number(result.lastID);
}

async function listStateUprisings(simulationId, stateId) {
  const rows = await all(
    `SELECT u.*, t.name AS target_name, w.name AS war_name, w.status AS war_status
     FROM simulation_uprisings u
     LEFT JOIN simulation_states t ON t.id = u.target_state_id
     LEFT JOIN simulation_wars w ON w.id = u.war_id
     WHERE u.simulation_id = ? AND u.state_id = ? ORDER BY u.id DESC;`,
    [simulationId, stateId]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    targetStateId: Number(row.target_state_id),
    targetName: row.target_name ?? null,
    warId: row.war_id === null ? null : Number(row.war_id),
    warName: row.war_name ?? null,
    warStatus: row.war_status ?? null,
    turnNumber: Number(row.turn_number),
    cityCount: parseJson(row.city_ids, []).length,
    cellCount: Number(row.cell_count)
  }));
}

export { applyUprisingTerritory, insertUprising, isStateInActiveWar, listStateUprisings, listUprisingStates };
