import { all } from '../config/database.js';
import { resolveCityEconomy } from '../models/simulationCityEconomyModel.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { buildStateStatisticsExtras } from '../models/simulationStatisticsExtrasModel.js';
import { loadTechnology, loadTechnologyOwners } from './science/technologyRepository.js';
import { armySoldiersSql } from './simulationArmySoldiersSql.js';
import { loadCityEconomyContext } from './simulationCityEconomyContextRepository.js';
import { listSimulationCities, listSimulationFactories } from './simulationCityRepository.js';

function countByCity(rows) {
  return new Map(rows.map((row) => [Number(row.city_id), Number(row.count ?? 0)]));
}

// Map(stateId -> { unemploymentPercent, factoryCount, universityCount, infrastructureAvg, soldiers }) (REQ-SW-510).
async function loadStateStatisticsExtras(simulationId) {
  const stateRows = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;', [simulationId]);
  const cities = await listSimulationCities(simulationId);
  const factories = await listSimulationFactories(simulationId);
  const factoriesByCity = groupFactoriesByCity(factories);
  const context = await loadCityEconomyContext(simulationId);
  const employment = cities.map((city) => resolveCityEconomy(city, factoriesByCity.get(city.id) ?? [], context).income);
  const universityRows = await all(
    'SELECT city_id, COUNT(*) AS count FROM simulation_universities WHERE simulation_id = ? GROUP BY city_id;',
    [simulationId]
  );
  const soldierRows = await all(
    `SELECT a.state_id, SUM(${armySoldiersSql('a.id')}) AS soldiers FROM simulation_armies a
     WHERE a.simulation_id = ? GROUP BY a.state_id;`,
    [simulationId]
  );
  const countCity = async (table) => countByCity(await all(
    `SELECT city_id, COUNT(*) AS count FROM ${table} WHERE simulation_id = ? GROUP BY city_id;`, [simulationId]
  ));
  const engineerRows = await all(
    'SELECT work_state_id, COUNT(*) AS count FROM simulation_engineers WHERE simulation_id = ? GROUP BY work_state_id;',
    [simulationId]
  );
  const memberships = await all(
    'SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );
  return buildStateStatisticsExtras({
    stateIds: stateRows.map((row) => Number(row.id)),
    cities,
    employment,
    factoryCounts: new Map([...factoriesByCity].map(([cityId, list]) => [Number(cityId), list.length])),
    universityCounts: countByCity(universityRows),
    companyCounts: await countCity('simulation_development_companies'),
    centerCounts: await countCity('simulation_science_centers'),
    engineersByState: new Map(engineerRows.map((row) => [Number(row.work_state_id), Number(row.count)])),
    soldiersByState: new Map(soldierRows.map((row) => [Number(row.state_id), Number(row.soldiers ?? 0)])),
    memberships
  });
}

// Map("stateId:turn" -> zbir rashoda poteza) za zatvorene poteze od pocetka knjige rashoda.
async function loadStateTurnExpenseTotals(simulationId, beforeTurn) {
  const rows = await all(
    `SELECT state_id, turn_number, SUM(amount) AS amount FROM simulation_state_turn_expenses
     WHERE simulation_id = ? AND turn_number < ? GROUP BY state_id, turn_number;`,
    [simulationId, beforeTurn]
  );
  return new Map(rows.map((row) => [`${Number(row.state_id)}:${Number(row.turn_number)}`, Number(row.amount ?? 0)]));
}

// Map(stateId -> zbir nivoa svih grana); članice konfederacije imaju njen zajednički zbir (REQ-SW-1746).
async function loadTechnologyLevelSums(simulationId, stateIds) {
  const ownerOf = await loadTechnologyOwners(simulationId);
  const technology = await loadTechnology(simulationId);
  return new Map(stateIds.map((stateId) => [
    Number(stateId), Object.values(technology.get(ownerOf(stateId)) ?? {}).reduce((sum, branch) => sum + branch.level, 0)
  ]));
}

// Zbirovi knjiga po državi i potezu za prihod razvojnih kompanija i trošak nauke (REQ-SW-1746).
async function loadStateTurnCategoryTotals(simulationId, table, categories, beforeTurn) {
  const rows = await all(
    `SELECT state_id, turn_number, SUM(amount) AS amount FROM ${table}
     WHERE simulation_id = ? AND turn_number < ? AND category IN (${categories.map(() => '?').join(', ')})
     GROUP BY state_id, turn_number;`,
    [simulationId, beforeTurn, ...categories]
  );
  return new Map(rows.map((row) => [`${Number(row.state_id)}:${Number(row.turn_number)}`, Number(row.amount ?? 0)]));
}

export { loadStateStatisticsExtras, loadStateTurnCategoryTotals, loadStateTurnExpenseTotals, loadTechnologyLevelSums };
