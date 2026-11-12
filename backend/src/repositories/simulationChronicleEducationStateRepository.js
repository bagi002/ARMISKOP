import { all } from '../config/database.js';
import { resolveUniversityLevel } from '../../../shared/education/universityPolicy.js';

// Obrazovanje za snimak hronike: najbolji inzenjer sveta i nivoi univerziteta (REQ-SW-283).
async function loadChronicleEducation(simulationId) {
  const [engineer] = await all(
    `SELECT e.id, e.first_name, e.last_name, e.level, e.work_state_id, s.name AS state_name
     FROM simulation_engineers e LEFT JOIN simulation_states s ON s.id = e.work_state_id
     WHERE e.simulation_id = ? ORDER BY e.level DESC, e.xp DESC, e.id ASC LIMIT 1;`,
    [simulationId]
  );
  const universities = await all(
    `SELECT u.id, u.name, u.xp, u.city_id, c.name AS city_name, c.state_id
     FROM simulation_universities u LEFT JOIN simulation_cities c ON c.id = u.city_id WHERE u.simulation_id = ?;`,
    [simulationId]
  );
  return {
    topEngineer: engineer ? {
      id: Number(engineer.id),
      name: `${engineer.first_name} ${engineer.last_name}`,
      level: Number(engineer.level),
      state: { id: Number(engineer.work_state_id), name: engineer.state_name ?? '' }
    } : null,
    universities: Object.fromEntries(universities.map((row) => [row.id, {
      name: row.name,
      level: resolveUniversityLevel(row.xp),
      city: { id: Number(row.city_id), name: row.city_name ?? '' },
      stateId: row.state_id === null ? null : Number(row.state_id)
    }]))
  };
}

export { loadChronicleEducation };
