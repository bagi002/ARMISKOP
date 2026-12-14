import { all } from '../../config/database.js';

// Parovi revansizma (REQ-SW-804): ustanak ciji je rat zavrsen, a ustanicka drzava i dalje drzi teritoriju.
// Bez stateId vraca sve parove u simulaciji.
async function listRevanchePairs(simulationId, stateId = null) {
  const own = stateId === null ? '' : 'AND (u.state_id = ? OR u.target_state_id = ?)';
  const rows = await all(
    `SELECT DISTINCT u.state_id AS rebel_id, u.target_state_id AS target_id,
            rm.confederation_state_id AS rebel_confederation_id, tm.confederation_state_id AS target_confederation_id
       FROM simulation_uprisings u
       INNER JOIN simulation_wars w ON w.id = u.war_id AND w.status = 'completed'
       INNER JOIN simulation_states r ON r.id = u.state_id AND r.absorbed_into_state_id IS NULL
       INNER JOIN simulation_states t ON t.id = u.target_state_id AND t.absorbed_into_state_id IS NULL
       LEFT JOIN simulation_confederation_members rm ON rm.simulation_id = u.simulation_id AND rm.member_state_id = u.state_id
       LEFT JOIN simulation_confederation_members tm ON tm.simulation_id = u.simulation_id AND tm.member_state_id = u.target_state_id
      WHERE u.simulation_id = ? ${own}
        AND EXISTS (SELECT 1 FROM simulation_cities c WHERE c.simulation_id = u.simulation_id AND c.state_id = u.state_id)
      ORDER BY u.state_id, u.target_state_id;`,
    stateId === null ? [simulationId] : [simulationId, stateId, stateId]
  );
  const confederation = (value) => (value === null ? null : Number(value));
  return rows.map((row) => ({
    rebelId: Number(row.rebel_id), targetId: Number(row.target_id),
    rebelConfederationId: confederation(row.rebel_confederation_id), targetConfederationId: confederation(row.target_confederation_id)
  }));
}

// Gradovi koje drzi stateId, od najveceg udjela nacije nationalityId; minShare 0 vraca sve.
async function listHeldKinCityIds(simulationId, stateId, nationalityId, minShare) {
  const rows = await all(
    `SELECT c.id FROM simulation_cities c
       LEFT JOIN simulation_city_population_nationalities n ON n.city_id = c.id AND n.nationality_id = ?
      WHERE c.simulation_id = ? AND c.state_id = ?
        AND (? <= 0 OR (c.population > 0 AND COALESCE(n.population, 0) >= ? * c.population))
      ORDER BY CAST(COALESCE(n.population, 0) AS REAL) / MAX(c.population, 1) DESC, c.id;`,
    [nationalityId, simulationId, stateId, minShare, minShare]
  );
  return rows.map((row) => Number(row.id));
}

export { listHeldKinCityIds, listRevanchePairs };
