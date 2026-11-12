import { all } from '../../config/database.js';
import { normalizeSkillWeights } from '../../../../shared/education/index.js';

// Podaci za usmerenje univerziteta drzave (REQ-SW-452).
async function loadStateSkillLevels(simulationId, stateId, includeUnemployed) {
  const rows = await all(
    `SELECT e.skill, SUM(e.level) AS levels FROM simulation_engineers e
     LEFT JOIN simulation_factories f ON f.id = e.factory_id
     LEFT JOIN simulation_cities c ON c.id = f.city_id
     WHERE e.simulation_id = ? AND (c.state_id = ? OR (? = 1 AND e.factory_id IS NULL AND e.work_state_id = ?))
     GROUP BY e.skill;`,
    [simulationId, stateId, includeUnemployed ? 1 : 0, stateId]
  );
  return Object.fromEntries(rows.map((row) => [row.skill, Number(row.levels) || 0]));
}

async function countStateFactories(simulationId, stateId) {
  const [row] = await all(
    `SELECT COUNT(*) AS total FROM simulation_factories f INNER JOIN simulation_cities c ON c.id = f.city_id
     WHERE f.simulation_id = ? AND c.state_id = ?;`,
    [simulationId, stateId]
  );
  return Number(row?.total) || 0;
}

async function listStateUniversities(simulationId, stateId) {
  const rows = await all(
    `SELECT u.id, u.name, u.city_id, u.profile, u.skill_weights FROM simulation_universities u
     INNER JOIN simulation_cities c ON c.id = u.city_id
     WHERE u.simulation_id = ? AND c.state_id = ? ORDER BY u.id ASC;`,
    [simulationId, stateId]
  );
  return rows.map((row) => ({
    id: Number(row.id), name: row.name, cityId: Number(row.city_id), skillWeights: normalizeSkillWeights(row.skill_weights, row.profile)
  }));
}

export { countStateFactories, listStateUniversities, loadStateSkillLevels };
