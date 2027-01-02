import { all, run } from '../config/database.js';
import { mapEngineerRow } from '../models/simulationEngineerModel.js';

const FACTORY_ENGINEER_COLUMNS = 'e.id, e.factory_id, e.first_name, e.last_name, e.skill, e.level, e.work_perks';

async function listFactoryEngineerRowsBySimulation(simulationId) {
  return all(
    `SELECT ${FACTORY_ENGINEER_COLUMNS} FROM simulation_engineers e
     WHERE e.simulation_id = ? AND e.factory_id IS NOT NULL;`,
    [simulationId]
  );
}

async function listFactoryEngineerRowsByCity(cityId) {
  return all(
    `SELECT ${FACTORY_ENGINEER_COLUMNS} FROM simulation_engineers e
     INNER JOIN simulation_factories f ON f.id = e.factory_id
     WHERE f.city_id = ?;`,
    [cityId]
  );
}

async function listSimulationEngineers(simulationId) {
  const rows = await all('SELECT * FROM simulation_engineers WHERE simulation_id = ? ORDER BY id ASC;', [simulationId]);
  return rows.map(mapEngineerRow);
}

async function findSimulationEngineer(simulationId, engineerId) {
  const [row] = await all('SELECT * FROM simulation_engineers WHERE simulation_id = ? AND id = ?;', [simulationId, engineerId]);
  return row ? mapEngineerRow(row) : null;
}

async function listUniversityGraduates(universityId, limit = 5) {
  const rows = await all(
    'SELECT * FROM simulation_engineers WHERE university_id = ? ORDER BY graduated_turn DESC, id DESC LIMIT ?;',
    [universityId, limit]
  );
  return rows.map(mapEngineerRow);
}

async function countUniversityGraduates(universityId) {
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_engineers WHERE university_id = ?;', [universityId]);
  return Number(row?.total ?? 0);
}

async function insertEngineer(simulationId, engineer) {
  const result = await run(
    `INSERT INTO simulation_engineers (
       simulation_id, first_name, last_name, skill, level, xp, nationality_state_id, nationality_id, home_state_id, work_state_id,
       university_id, university_name, graduated_turn, arrived_state_turn, unemployed_since, career, perk_key, perk_xp, profession, preference
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      simulationId, engineer.firstName, engineer.lastName, engineer.skill, engineer.level, engineer.xp,
      engineer.homeStateId, engineer.nationalityId ?? null, engineer.homeStateId, engineer.workStateId, engineer.universityId,
      engineer.universityName, engineer.graduatedTurn, engineer.arrivedStateTurn, engineer.unemployedSince,
      JSON.stringify(engineer.career ?? []), engineer.perkKey ?? null, engineer.perkXp ?? 0,
      engineer.profession ?? null, engineer.preference ?? null
    ]
  );
  return Number(result.lastID);
}

async function updateEngineerState(engineer) {
  await run(
    `UPDATE simulation_engineers
     SET level = ?, xp = ?, work_state_id = ?, factory_id = ?, joined_factory_turn = ?, arrived_state_turn = ?,
       unemployed_since = ?, migrations = ?, career = ?, perk_xp = ?, workplace_type = ?, workplace_id = ?, job_note = ?,
       work_perks = ?
     WHERE id = ?;`,
    [
      engineer.level, engineer.xp, engineer.workStateId, engineer.factoryId, engineer.joinedFactoryTurn,
      engineer.arrivedStateTurn, engineer.unemployedSince, engineer.migrations, JSON.stringify(engineer.career ?? []),
      engineer.perkXp ?? 0, engineer.workplaceType ?? null, engineer.workplaceId ?? null,
      engineer.jobNote ? JSON.stringify(engineer.jobNote) : null, JSON.stringify(engineer.workPerks ?? []), engineer.id
    ]
  );
}

async function deleteEngineers(engineerIds) {
  for (const engineerId of engineerIds) {
    await run('DELETE FROM simulation_engineers WHERE id = ?;', [engineerId]);
  }
}

export {
  countUniversityGraduates,
  deleteEngineers,
  findSimulationEngineer,
  insertEngineer,
  listFactoryEngineerRowsByCity,
  listFactoryEngineerRowsBySimulation,
  listSimulationEngineers,
  listUniversityGraduates,
  updateEngineerState
};
