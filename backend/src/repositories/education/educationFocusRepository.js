import { all, run } from '../../config/database.js';
import { normalizeSkillWeights } from '../../../../shared/education/index.js';

// Podaci za usmerenje univerziteta drzave (REQ-SW-452).
async function loadStateSkillLevels(simulationId, coveredStateIds, includeUnemployed) {
  const placeholders = coveredStateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT e.skill, SUM(e.level) AS levels FROM simulation_engineers e
     LEFT JOIN simulation_factories f ON f.id = e.factory_id
     LEFT JOIN simulation_cities c ON c.id = f.city_id
     WHERE e.simulation_id = ? AND (c.state_id IN (${placeholders}) OR (? = 1 AND e.factory_id IS NULL AND e.workplace_type IS NULL AND e.work_state_id IN (${placeholders})))
     GROUP BY e.skill;`,
    [simulationId, ...coveredStateIds, includeUnemployed ? 1 : 0, ...coveredStateIds]
  );
  return Object.fromEntries(rows.map((row) => [row.skill, Number(row.levels) || 0]));
}

async function countStateFactories(simulationId, coveredStateIds) {
  const placeholders = coveredStateIds.map(() => '?').join(', ');
  const [row] = await all(
    `SELECT COUNT(*) AS total FROM simulation_factories f INNER JOIN simulation_cities c ON c.id = f.city_id
     WHERE f.simulation_id = ? AND c.state_id IN (${placeholders});`,
    [simulationId, ...coveredStateIds]
  );
  return Number(row?.total) || 0;
}

async function listStateUniversities(simulationId, coveredStateIds) {
  const placeholders = coveredStateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT u.id, u.name, u.city_id, c.state_id, u.profile, u.skill_weights FROM simulation_universities u
     INNER JOIN simulation_cities c ON c.id = u.city_id
     WHERE u.simulation_id = ? AND c.state_id IN (${placeholders}) ORDER BY u.id ASC;`,
    [simulationId, ...coveredStateIds]
  );
  return rows.map((row) => ({
    id: Number(row.id), name: row.name, cityId: Number(row.city_id), stateId: Number(row.state_id), skillWeights: normalizeSkillWeights(row.skill_weights, row.profile)
  }));
}

// Smjernica koju je igrac KF zadao univerzitetu clanice (REQ-SW-1505).
async function saveUniversityGuidance(universityId, confederationStateId, skillWeights) {
  await run('UPDATE simulation_universities SET guidance_weights = ?, guidance_state_id = ? WHERE id = ?;', [
    JSON.stringify(normalizeSkillWeights(skillWeights)), confederationStateId, universityId
  ]);
}

// { universityId: tezine } za univerzitete clanice kojima je smjernicu zadala njena sadasnja KF.
async function loadUniversityGuidanceTargets(simulationId, memberStateId, confederationStateId) {
  const rows = await all(
    `SELECT u.id, u.guidance_weights FROM simulation_universities u INNER JOIN simulation_cities c ON c.id = u.city_id
     WHERE u.simulation_id = ? AND c.state_id = ? AND u.guidance_state_id = ? AND u.guidance_weights IS NOT NULL;`,
    [simulationId, memberStateId, confederationStateId]
  );
  return Object.fromEntries(rows.map((row) => [Number(row.id), normalizeSkillWeights(row.guidance_weights)]));
}

export { countStateFactories, listStateUniversities, loadStateSkillLevels, loadUniversityGuidanceTargets, saveUniversityGuidance };
