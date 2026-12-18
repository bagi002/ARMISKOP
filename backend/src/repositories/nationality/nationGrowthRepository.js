import { all } from '../../config/database.js';

// Podaci za ulaganje u svoju naciju (REQ-SW-934): gradovi koje drzava drzi, titularna nacija i udio u rodjenima.
// Konfederacija, UN i drzava bez titularne nacionalnosti nemaju redova.
async function listHeldCityNationShares(simulationId, stateId) {
  const rows = await all(
    `SELECT c.id, c.population, COALESCE(SUM(n.population), 0) AS total,
            COALESCE(SUM(CASE WHEN n.nationality_id = s.nationality_id THEN n.population ELSE 0 END), 0) AS own,
            COALESCE((SELECT b.percent FROM simulation_city_birth_shares b
                       WHERE b.city_id = c.id AND b.nationality_id = s.nationality_id), 0) AS birth_percent
       FROM simulation_states s
       INNER JOIN simulation_cities c ON c.state_id = s.id AND c.simulation_id = s.simulation_id
       LEFT JOIN simulation_city_population_nationalities n ON n.city_id = c.id
      WHERE s.simulation_id = ? AND s.id = ? AND s.nationality_id IS NOT NULL
        AND COALESCE(s.is_confederation, 0) = 0 AND COALESCE(s.is_un_entity, 0) = 0
      GROUP BY c.id ORDER BY c.id;`,
    [simulationId, stateId]
  );
  return rows.map((row) => ({
    id: Number(row.id), population: Number(row.population) || 0, own: Number(row.own), total: Number(row.total),
    birthPercent: Math.min(100, Number(row.birth_percent))
  }));
}

// Gradovi koje je drzava oduzela drugoj: uzeti ustankom ili pripojeni mirom, a i dalje ih drzi.
async function listTakenCityIds(simulationId, stateId) {
  const rows = await all(
    `SELECT c.id FROM simulation_uprisings u, json_each(u.city_ids) taken
       INNER JOIN simulation_cities c ON c.id = taken.value AND c.simulation_id = u.simulation_id AND c.state_id = u.state_id
      WHERE u.simulation_id = ? AND u.state_id = ?
     UNION
     SELECT c.id FROM simulation_war_peace_zone_settlements z, json_each(z.map_cells) cell
       INNER JOIN simulation_cities c ON c.map_cell = cell.value AND c.simulation_id = z.simulation_id AND c.state_id = z.holder_state_id
      WHERE z.simulation_id = ? AND z.holder_state_id = ? AND z.decision = 'annex';`,
    [simulationId, stateId, simulationId, stateId]
  );
  return new Set(rows.map((row) => Number(row.id)));
}

export { listHeldCityNationShares, listTakenCityIds };
