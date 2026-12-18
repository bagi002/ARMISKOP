import { all } from '../../config/database.js';

// Parovi ustanickih drzava iz iste maticne drzave koje drze gradove (REQ-SW-928). Clanice iste konfederacije i
// drzave iste nacije nemaju spor.
async function listSiblingRebelPairs(simulationId) {
  const rows = await all(
    `WITH rebels AS (
       SELECT DISTINCT u.state_id, u.target_state_id, s.nationality_id, m.confederation_state_id
         FROM simulation_uprisings u
         INNER JOIN simulation_states s ON s.id = u.state_id AND s.absorbed_into_state_id IS NULL
         LEFT JOIN simulation_confederation_members m ON m.simulation_id = u.simulation_id AND m.member_state_id = u.state_id
        WHERE u.simulation_id = ?
          AND EXISTS (SELECT 1 FROM simulation_cities c WHERE c.simulation_id = u.simulation_id AND c.state_id = u.state_id)
     )
     SELECT DISTINCT a.state_id AS left_id, b.state_id AS right_id,
            a.nationality_id AS left_nationality_id, b.nationality_id AS right_nationality_id
       FROM rebels a INNER JOIN rebels b ON b.target_state_id = a.target_state_id AND b.state_id > a.state_id
      WHERE (a.nationality_id IS NULL OR b.nationality_id IS NULL OR a.nationality_id <> b.nationality_id)
        AND (a.confederation_state_id IS NULL OR b.confederation_state_id IS NULL
             OR a.confederation_state_id <> b.confederation_state_id)
      ORDER BY left_id, right_id;`,
    [simulationId]
  );
  const nullable = (value) => (value === null ? null : Number(value));
  return rows.map((row) => ({
    leftId: Number(row.left_id), rightId: Number(row.right_id),
    leftNationalityId: nullable(row.left_nationality_id), rightNationalityId: nullable(row.right_nationality_id)
  }));
}

// Gradovi koje drzi holderId, a trazi ih claimantId: po udjelu nacije, upisanom cilju ili vlastitom ustanku.
async function listContestedCityIds(simulationId, { holderId, claimantId, nationalityId, minShare }) {
  const rows = await all(
    `SELECT c.id FROM simulation_cities c
      WHERE c.simulation_id = ? AND c.state_id = ?
        AND (EXISTS (SELECT 1 FROM simulation_city_population_nationalities n
                      WHERE n.city_id = c.id AND n.nationality_id = ? AND c.population > 0 AND n.population >= ? * c.population)
          OR EXISTS (SELECT 1 FROM simulation_state_goals g INNER JOIN json_each(g.params_json, '$.cityIds') claimed
                      WHERE g.simulation_id = c.simulation_id AND g.state_id = ? AND g.status = 'active'
                        AND g.kind IN ('control_cities', 'form_state') AND claimed.value = c.id)
          OR EXISTS (SELECT 1 FROM simulation_uprisings u INNER JOIN json_each(u.city_ids) risen
                      WHERE u.simulation_id = c.simulation_id AND u.state_id = ? AND risen.value = c.id))
      ORDER BY c.id;`,
    [simulationId, holderId, nationalityId, minShare, claimantId, claimantId]
  );
  return rows.map((row) => Number(row.id));
}

export { listContestedCityIds, listSiblingRebelPairs };
