import { all, run } from '../config/database.js';
import {
  deriveProfileFromWeights,
  normalizeProfessionWeights,
  normalizeSkillWeights,
  normalizeUniversityProfile,
  resolveUniversityLevel
} from '../../../shared/education/index.js';

function mapUniversityRow(row) {
  const xp = Number(row.xp ?? 0);
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    cityId: Number(row.city_id),
    name: row.name,
    xp,
    level: resolveUniversityLevel(xp),
    profile: normalizeUniversityProfile(row.profile),
    skillWeights: normalizeSkillWeights(row.skill_weights, normalizeUniversityProfile(row.profile)),
    professionWeights: normalizeProfessionWeights(row.profession_weights),
    builtTurn: Number(row.built_turn ?? 0),
    cityName: row.city_name ?? null,
    cityCell: row.map_cell === undefined ? null : Number(row.map_cell),
    stateId: row.state_id === undefined ? null : Number(row.state_id),
    upkeepStateId: Number(row.upkeep_confederation_id ?? row.state_id),
    upkeepConfederationName: row.upkeep_confederation_name ?? null
  };
}

// Odrzavanje placa konfederacija koja je gradila dok je vlasnik grada njena clanica, inace vlasnik grada (REQ-SW-737).
const UNIVERSITY_SELECT = `
  SELECT u.*, c.name AS city_name, c.map_cell, c.state_id,
    payer.id AS upkeep_confederation_id, payer.name AS upkeep_confederation_name
  FROM simulation_universities u
  INNER JOIN simulation_cities c ON c.id = u.city_id
  LEFT JOIN simulation_confederation_members link
    ON link.confederation_state_id = u.upkeep_payer_state_id AND link.member_state_id = c.state_id
  LEFT JOIN simulation_states payer ON payer.id = link.confederation_state_id
`;

async function listSimulationUniversities(simulationId) {
  const rows = await all(`${UNIVERSITY_SELECT} WHERE u.simulation_id = ? ORDER BY u.id ASC;`, [simulationId]);
  return rows.map(mapUniversityRow);
}

async function listCityUniversities(cityId) {
  const rows = await all(`${UNIVERSITY_SELECT} WHERE u.city_id = ? ORDER BY u.id ASC;`, [cityId]);
  return rows.map(mapUniversityRow);
}

async function findCityUniversity(cityId, universityId) {
  const [row] = await all(`${UNIVERSITY_SELECT} WHERE u.city_id = ? AND u.id = ?;`, [cityId, universityId]);
  return row ? mapUniversityRow(row) : null;
}

// builderStateId: drzava koja placa gradnju; cuva se samo kada nije vlasnik grada.
async function insertUniversity(simulationId, cityId, { name, skillWeights, turnNumber, builderStateId = null }) {
  const weights = normalizeSkillWeights(skillWeights);
  const result = await run(
    `INSERT INTO simulation_universities (
       simulation_id, city_id, name, xp, profile, skill_weights, built_turn, upkeep_payer_state_id
     ) VALUES (?, ?, ?, 0, ?, ?, ?, (SELECT ? FROM simulation_cities WHERE id = ? AND state_id <> ?));`,
    [simulationId, cityId, name, deriveProfileFromWeights(weights), JSON.stringify(weights), turnNumber, builderStateId, cityId, builderStateId]
  );
  return Number(result.lastID);
}

async function updateUniversityXp(universityId, xp) {
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [Math.max(0, xp), universityId]);
}

// Profil u bazi je izveden iz tezina (za filtere i prikaz).
async function updateUniversityDetails(universityId, { name, skillWeights, professionWeights }) {
  if (professionWeights) {
    await run('UPDATE simulation_universities SET profession_weights = ? WHERE id = ?;', [
      JSON.stringify(normalizeProfessionWeights(professionWeights)), universityId
    ]);
  }
  const weights = normalizeSkillWeights(skillWeights);
  await run('UPDATE simulation_universities SET name = ?, profile = ?, skill_weights = ? WHERE id = ?;', [
    name,
    deriveProfileFromWeights(weights),
    JSON.stringify(weights),
    universityId
  ]);
}

export {
  findCityUniversity,
  insertUniversity,
  listCityUniversities,
  listSimulationUniversities,
  mapUniversityRow,
  updateUniversityDetails,
  updateUniversityXp
};
