import { all } from '../../config/database.js';

// Gradovi iz ustanaka kao izvor nacionalnih ciljeva (REQ-SW-770). Cita se evidencija ustanaka, pa cilj
// ostaje trajan i kada raspored po godinama zamijeni ciljeve drzave.

// Svi gradovi koje je drzava izgubila u ustancima, sa trenutnim drzaocem i njegovom konfederacijom.
async function listCitiesLostToUprisings(simulationId, stateId) {
  const rows = await all(
    `SELECT DISTINCT c.id, c.state_id, m.confederation_state_id
       FROM simulation_uprisings u
       INNER JOIN json_each(u.city_ids) lost
       INNER JOIN simulation_cities c ON c.id = lost.value AND c.simulation_id = u.simulation_id
       LEFT JOIN simulation_confederation_members m ON m.simulation_id = c.simulation_id AND m.member_state_id = c.state_id
      WHERE u.simulation_id = ? AND u.target_state_id = ?
      ORDER BY c.id;`,
    [simulationId, stateId]
  );
  return rows.map((row) => ({
    cityId: Number(row.id),
    holderId: Number(row.state_id),
    holderConfederationId: row.confederation_state_id === null ? null : Number(row.confederation_state_id)
  }));
}

// Gradovi sa bar minShare stanovnika nacije koje drzi protivnik u aktivnom ratu iz ustanka ove drzave, od
// najveceg udjela. Bez aktivnog ustanka lista je prazna.
async function listUprisingKinCities(simulationId, stateId, nationalityId, { minShare, limit }) {
  const rows = await all(
    `SELECT c.id FROM simulation_cities c
       INNER JOIN simulation_city_population_nationalities n ON n.city_id = c.id AND n.nationality_id = ?
      WHERE c.simulation_id = ? AND c.population > 0 AND n.population >= ? * c.population
        AND c.state_id IN (
          SELECT enemy.state_id FROM simulation_uprisings u
            INNER JOIN simulation_wars w ON w.id = u.war_id AND w.status = 'active'
            INNER JOIN simulation_war_participants own ON own.war_id = w.id AND own.state_id = u.state_id AND own.status = 'active'
            INNER JOIN simulation_war_participants enemy ON enemy.war_id = w.id AND enemy.side <> own.side AND enemy.status = 'active'
           WHERE u.simulation_id = c.simulation_id AND u.state_id = ?)
      ORDER BY CAST(n.population AS REAL) / c.population DESC, c.id LIMIT ?;`,
    [nationalityId, simulationId, minShare, stateId, limit]
  );
  return rows.map((row) => Number(row.id));
}

export { listCitiesLostToUprisings, listUprisingKinCities };
