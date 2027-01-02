import { all, run } from '../../config/database.js';
import { resolveScienceCenterLevel } from '../../../../shared/science/index.js';
import { resolveUniversityLevel } from '../../../../shared/education/index.js';

// Opremu i gradnju plaća konfederacija dok je vlasnik grada njena članica, kao kod univerziteta (REQ-SW-737).
const CENTER_SELECT = `
  SELECT z.*, u.name AS university_name, u.xp AS university_xp, c.name AS city_name, c.state_id,
    payer.id AS upkeep_confederation_id
  FROM simulation_science_centers z
  INNER JOIN simulation_universities u ON u.id = z.university_id
  INNER JOIN simulation_cities c ON c.id = z.city_id
  LEFT JOIN simulation_confederation_members link
    ON link.confederation_state_id = z.upkeep_payer_state_id AND link.member_state_id = c.state_id
  LEFT JOIN simulation_states payer ON payer.id = link.confederation_state_id
`;

function mapCenterRow(row) {
  const xp = Number(row.xp ?? 0);
  const universityLevel = resolveUniversityLevel(Number(row.university_xp));
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    cityId: Number(row.city_id),
    cityName: row.city_name,
    stateId: Number(row.state_id),
    universityId: Number(row.university_id),
    universityName: row.university_name,
    universityLevel,
    name: `Naučni centar – ${row.university_name}`,
    xp,
    level: resolveScienceCenterLevel(xp, universityLevel),
    branch: row.branch,
    builtTurn: Number(row.built_turn),
    upkeepStateId: Number(row.upkeep_confederation_id ?? row.state_id)
  };
}

async function listSimulationScienceCenters(simulationId) {
  return (await all(`${CENTER_SELECT} WHERE z.simulation_id = ? ORDER BY z.id;`, [simulationId])).map(mapCenterRow);
}

async function listCityScienceCenters(cityId) {
  return (await all(`${CENTER_SELECT} WHERE z.city_id = ? ORDER BY z.id;`, [cityId])).map(mapCenterRow);
}

async function insertScienceCenter(simulationId, cityId, { universityId, branch, turnNumber, builderStateId = null }) {
  const result = await run(
    `INSERT INTO simulation_science_centers (simulation_id, city_id, university_id, xp, branch, built_turn, upkeep_payer_state_id)
     VALUES (?, ?, ?, 0, ?, ?, (SELECT ? FROM simulation_cities WHERE id = ? AND state_id <> ?));`,
    [simulationId, cityId, universityId, branch, turnNumber, builderStateId, cityId, builderStateId]
  );
  return Number(result.lastID);
}

async function updateScienceCenterXp(centerId, xp) {
  await run('UPDATE simulation_science_centers SET xp = ? WHERE id = ?;', [Math.max(0, xp), centerId]);
}

async function updateScienceCenterBranch(centerId, branch) {
  await run('UPDATE simulation_science_centers SET branch = ? WHERE id = ?;', [branch, centerId]);
}

export {
  insertScienceCenter, listCityScienceCenters, listSimulationScienceCenters, updateScienceCenterBranch, updateScienceCenterXp
};
