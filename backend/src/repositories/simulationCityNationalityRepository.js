import { all, run } from '../config/database.js';
import { reconcileComposition } from '../../../shared/economy/index.js';
import { resolveCityOfficialStateId } from '../models/simulationCityOccupationModel.js';

// Nacionalni sastav gradova (REQ-SW-209): Map(cityId -> Map(nationalityStateId -> broj stanovnika)).
async function loadCityCompositions(simulationId) {
  const rows = await all(
    'SELECT city_id, nationality_state_id, population FROM simulation_city_nationalities WHERE simulation_id = ?;',
    [simulationId]
  );
  const byCity = new Map();
  rows.forEach((row) => {
    const cityId = Number(row.city_id);
    if (!byCity.has(cityId)) byCity.set(cityId, new Map());
    byCity.get(cityId).set(Number(row.nationality_state_id), Number(row.population));
  });
  return byCity;
}

async function writeCityComposition(simulationId, cityId, composition) {
  await run('DELETE FROM simulation_city_nationalities WHERE city_id = ?;', [cityId]);
  for (const [nationalityStateId, population] of composition) {
    if (population <= 0) continue;
    await run(
      `INSERT INTO simulation_city_nationalities (simulation_id, city_id, nationality_state_id, population)
       VALUES (?, ?, ?, ?);`,
      [simulationId, cityId, nationalityStateId, population]
    );
  }
}

// Gradovi ciji se zbir nacionalnosti razlikuje od broja stanovnika (novi grad, starija baza) se usaglasavaju:
// visak dobija nacionalnost zvanicnog vlasnika celije (ili drzave koja drzi grad), manjak se oduzima srazmerno.
async function reconcileCityNationalities(simulationId, map) {
  const mismatched = await all(
    `
      SELECT c.id, c.state_id, c.map_cell, c.population, COALESCE(SUM(n.population), 0) AS nationality_total
      FROM simulation_cities c
      LEFT JOIN simulation_city_nationalities n ON n.city_id = c.id
      WHERE c.simulation_id = ?
      GROUP BY c.id
      HAVING nationality_total <> c.population;
    `,
    [simulationId]
  );
  if (mismatched.length === 0) return;

  const compositions = await loadCityCompositions(simulationId);
  for (const row of mismatched) {
    const cityId = Number(row.id);
    const official = resolveCityOfficialStateId(map, { cell: Number(row.map_cell) });
    const home = official ?? Number(row.state_id);
    const next = reconcileComposition(compositions.get(cityId) ?? new Map(), Number(row.population), home);
    await writeCityComposition(simulationId, cityId, next);
  }
}

const NATIONALITY_SELECT = `
  SELECT n.nationality_state_id, SUM(n.population) AS population, s.name AS state_name, s.color AS state_color
  FROM simulation_city_nationalities n
  INNER JOIN simulation_cities c ON c.id = n.city_id
  LEFT JOIN simulation_states s ON s.id = n.nationality_state_id
`;

function mapNationalityRow(row) {
  return {
    stateId: Number(row.nationality_state_id),
    stateName: row.state_name ?? `Drzava #${row.nationality_state_id}`,
    stateColor: row.state_color ?? null,
    population: Number(row.population)
  };
}

async function listCityNationalities(cityId) {
  const rows = await all(`${NATIONALITY_SELECT} WHERE n.city_id = ? GROUP BY n.nationality_state_id;`, [cityId]);
  return rows.map(mapNationalityRow);
}

// Zbir svih gradova koje drzava drzi.
async function listStateNationalities(simulationId, stateId) {
  const rows = await all(
    `${NATIONALITY_SELECT} WHERE c.simulation_id = ? AND c.state_id = ? GROUP BY n.nationality_state_id;`,
    [simulationId, stateId]
  );
  return rows.map(mapNationalityRow);
}

export {
  listCityNationalities,
  listStateNationalities,
  loadCityCompositions,
  reconcileCityNationalities,
  writeCityComposition
};
