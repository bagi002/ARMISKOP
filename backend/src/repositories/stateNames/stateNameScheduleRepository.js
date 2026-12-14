import { all, run } from '../../config/database.js';

// Raspored istorijskih imena drzava i istorija promjena (REQ-SW-709).

function parseJson(text, fallback) {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

async function saveStateNameSchedule(simulationId, { stateId, baseName, baseArmyNames, startConfederationId, schedule }) {
  await run(
    `INSERT INTO simulation_state_name_schedules (state_id, simulation_id, base_name, base_army_names, start_confederation_id, schedule_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(state_id) DO UPDATE SET base_name = excluded.base_name, base_army_names = excluded.base_army_names,
       start_confederation_id = excluded.start_confederation_id, schedule_json = excluded.schedule_json;`,
    [stateId, simulationId, baseName, JSON.stringify(baseArmyNames ?? []), startConfederationId ?? null, JSON.stringify(schedule)]
  );
}

// Redovi rasporeda sa trenutnim stanjem drzave: ime, clanstvo u KF i broj clanica (kada je drzava KF).
async function listStateNameScheduleRows(simulationId, stateId = null) {
  const rows = await all(
    `SELECT n.*, s.name AS current_name,
       (SELECT m.confederation_state_id FROM simulation_confederation_members m
         WHERE m.simulation_id = n.simulation_id AND m.member_state_id = n.state_id) AS confederation_id,
       CASE WHEN s.is_confederation = 1 THEN (SELECT COUNT(*) FROM simulation_confederation_members m
         WHERE m.simulation_id = n.simulation_id AND m.confederation_state_id = n.state_id) ELSE NULL END AS member_count
     FROM simulation_state_name_schedules n INNER JOIN simulation_states s ON s.id = n.state_id
     WHERE n.simulation_id = ? AND s.absorbed_into_state_id IS NULL
       ${stateId === null ? '' : 'AND n.state_id = ?'} ORDER BY n.state_id;`,
    stateId === null ? [simulationId] : [simulationId, stateId]
  );
  return rows.map((row) => ({
    stateId: Number(row.state_id),
    currentName: row.current_name,
    baseName: row.base_name,
    baseArmyNames: parseJson(row.base_army_names, []),
    startConfederationId: row.start_confederation_id === null ? null : Number(row.start_confederation_id),
    confederationId: row.confederation_id === null ? null : Number(row.confederation_id),
    memberCount: row.member_count === null ? null : Number(row.member_count),
    schedule: parseJson(row.schedule_json, [])
  }));
}

async function isStateNameTaken(simulationId, name, exceptStateId) {
  const [row] = await all(
    'SELECT COUNT(*) AS n FROM simulation_states WHERE simulation_id = ? AND id <> ? AND absorbed_into_state_id IS NULL AND LOWER(name) = LOWER(?);',
    [simulationId, exceptStateId, name]
  );
  return Number(row?.n) > 0;
}

async function renameState(simulationId, stateId, name) {
  await run('UPDATE simulation_states SET name = ? WHERE simulation_id = ? AND id = ?;', [name, simulationId, stateId]);
}

async function listStateArmies(simulationId, stateId) {
  return all('SELECT id, name FROM simulation_armies WHERE simulation_id = ? AND state_id = ? ORDER BY id;', [simulationId, stateId]);
}

async function isArmyNameTaken(simulationId, name, exceptArmyId) {
  const [row] = await all('SELECT COUNT(*) AS n FROM simulation_armies WHERE simulation_id = ? AND id <> ? AND LOWER(name) = LOWER(?);',
    [simulationId, exceptArmyId, name]);
  return Number(row?.n) > 0;
}

async function renameArmy(simulationId, armyId, name) {
  await run('UPDATE simulation_armies SET name = ? WHERE simulation_id = ? AND id = ?;', [name, simulationId, armyId]);
}

async function insertStateNameChange(simulationId, change) {
  await run(
    `INSERT INTO simulation_state_name_changes
       (simulation_id, state_id, turn_number, year, old_name, new_name, old_army_name, new_army_name, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, change.stateId, change.turnNumber, change.year, change.oldName, change.newName,
      change.oldArmyName ?? null, change.newArmyName ?? null, change.note ?? null]
  );
}

async function listStateNameChanges(simulationId, fromTurn) {
  return all('SELECT * FROM simulation_state_name_changes WHERE simulation_id = ? AND turn_number >= ? ORDER BY id;', [simulationId, fromTurn]);
}

export {
  insertStateNameChange,
  isArmyNameTaken,
  isStateNameTaken,
  listStateArmies,
  listStateNameChanges,
  listStateNameScheduleRows,
  renameArmy,
  renameState,
  saveStateNameSchedule
};
