import { all } from '../../config/database.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { cachedInPhase } from '../cache/phaseCache.js';
import { findSimulationMapForEconomy } from '../simulationMapRepository.js';

// Podaci za cilj jacanja vojske (REQ-SW-926).
function loadCityOwnership(simulationId) {
  return cachedInPhase(`cityOwnership:${simulationId}`, async () => {
    const map = await findSimulationMapForEconomy(simulationId);
    const rows = await all('SELECT id, state_id, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
    return rows.map((row) => {
      const holderId = row.state_id === null ? null : Number(row.state_id);
      const official = map && row.map_cell !== null ? resolveCityOfficialStateId(map, { cell: row.map_cell }) : null;
      return { cityId: Number(row.id), holderId, officialId: official === null ? holderId : Number(official) };
    });
  });
}

async function isConfederation(simulationId, stateId) {
  const [row] = await all('SELECT COALESCE(is_confederation, 0) AS flag FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  return Number(row?.flag) === 1;
}

// Saveznici, konfederacija i njene clanice ne drze grad "protiv" drzave.
async function listFriendlyStateIds(simulationId, stateId) {
  const rows = await all(
    `SELECT CASE WHEN state_a_id = ?1 THEN state_b_id ELSE state_a_id END AS id FROM simulation_treaties
      WHERE simulation_id = ?2 AND kind = 'alliance' AND status = 'active' AND (state_a_id = ?1 OR state_b_id = ?1)
     UNION SELECT confederation_state_id FROM simulation_confederation_members WHERE simulation_id = ?2 AND member_state_id = ?1
     UNION SELECT other.member_state_id FROM simulation_confederation_members own
       INNER JOIN simulation_confederation_members other ON other.simulation_id = own.simulation_id
         AND other.confederation_state_id = own.confederation_state_id
      WHERE own.simulation_id = ?2 AND own.member_state_id = ?1;`,
    [stateId, simulationId]
  );
  return new Set([Number(stateId), ...rows.map((row) => Number(row.id))]);
}

export { isConfederation, listFriendlyStateIds, loadCityOwnership };
