import { all, run } from '../config/database.js';
import { reconcileComposition } from '../../../shared/economy/index.js';
import { listCitiesWithoutBirthShares, saveBirthShares } from './nationality/cityBirthShareRepository.js';
import { loadStateNationalityMap } from './nationality/nationalityCatalogRepository.js';
import { resolveCityOfficialStateId } from '../models/simulationCityOccupationModel.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';

// Nacionalni sastav gradova (REQ-SW-209): Map(cityId -> Map(nationalityId -> broj stanovnika)).
// U potezu je rezultat zajednicki i samo za citanje (REQ-SW-792).
function loadCityCompositions(simulationId) {
  return cachedTurnLoad(`cityCompositions:${simulationId}`, () => readCityCompositions(simulationId));
}

async function readCityCompositions(simulationId) {
  const rows = await all(
    'SELECT city_id, nationality_id, population FROM simulation_city_population_nationalities WHERE simulation_id = ?;',
    [simulationId]
  );
  const byCity = new Map();
  rows.forEach((row) => {
    const cityId = Number(row.city_id);
    if (!byCity.has(cityId)) byCity.set(cityId, new Map());
    byCity.get(cityId).set(Number(row.nationality_id), Number(row.population));
  });
  return byCity;
}

async function writeCityComposition(simulationId, cityId, composition) {
  await run('DELETE FROM simulation_city_population_nationalities WHERE city_id = ?;', [cityId]);
  const entries = [...composition].filter(([, population]) => !(population <= 0));
  if (entries.length === 0) return;
  // Svi redovi grada u jednoj naredbi, istim redom (REQ-SW-793).
  await run(
    `INSERT INTO simulation_city_population_nationalities (simulation_id, city_id, nationality_id, population)
     VALUES ${entries.map(() => '(?, ?, ?, ?)').join(', ')};`,
    entries.flatMap(([nationalityId, population]) => [simulationId, cityId, nationalityId, population])
  );
}

function resolveHomeNationality(map, titular, city) {
  return titular.get(resolveCityOfficialStateId(map, city)) ?? titular.get(city.stateId);
}

// Gradovi ciji se zbir nacionalnosti razlikuje od broja stanovnika (novi grad, starija baza) se usaglasavaju:
// visak dobija titularnu nacionalnost zvanicnog vlasnika celije (ili drzave koja drzi grad), manjak se oduzima
// srazmerno. Nov grad bez sheme rodjenih dobija 100% te nacionalnosti (REQ-SW-642); shema poslije ne prati vlasnika.
async function reconcileCityNationalities(simulationId, map) {
  const mismatched = await all(
    `
      SELECT c.id, c.state_id, c.map_cell, c.population, COALESCE(SUM(n.population), 0) AS nationality_total
      FROM simulation_cities c
      LEFT JOIN simulation_city_population_nationalities n ON n.city_id = c.id
      WHERE c.simulation_id = ?
      GROUP BY c.id
      HAVING nationality_total <> c.population;
    `,
    [simulationId]
  );
  const unplanned = await listCitiesWithoutBirthShares(simulationId);
  if (mismatched.length === 0 && unplanned.length === 0) return;

  const titular = await loadStateNationalityMap(simulationId);
  for (const city of unplanned) {
    const home = resolveHomeNationality(map, titular, city);
    if (home !== undefined) await saveBirthShares(simulationId, city.id, new Map([[home, 100]]));
  }
  if (mismatched.length === 0) return;
  const compositions = await loadCityCompositions(simulationId);
  for (const row of mismatched) {
    const cityId = Number(row.id);
    const home = resolveHomeNationality(map, titular, { cell: Number(row.map_cell), stateId: Number(row.state_id) });
    if (home === undefined) continue;
    const next = reconcileComposition(compositions.get(cityId) ?? new Map(), Number(row.population), home);
    await writeCityComposition(simulationId, cityId, next);
  }
}

const NATIONALITY_SELECT = `
  SELECT n.nationality_id, SUM(n.population) AS population, e.name AS nationality_name, e.color AS nationality_color
  FROM simulation_city_population_nationalities n
  INNER JOIN simulation_cities c ON c.id = n.city_id
  LEFT JOIN simulation_nationalities e ON e.id = n.nationality_id
`;

function mapNationalityRow(row) {
  return {
    nationalityId: Number(row.nationality_id),
    name: row.nationality_name ?? `Nacionalnost #${row.nationality_id}`,
    color: row.nationality_color ?? null,
    population: Number(row.population)
  };
}

async function listCityNationalities(cityId) {
  const rows = await all(`${NATIONALITY_SELECT} WHERE n.city_id = ? GROUP BY n.nationality_id;`, [cityId]);
  return rows.map(mapNationalityRow);
}

// Zbir svih gradova koje drzava drzi.
async function listStateNationalities(simulationId, stateId) {
  const rows = await all(
    `${NATIONALITY_SELECT} WHERE c.simulation_id = ? AND c.state_id = ? GROUP BY n.nationality_id;`,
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
