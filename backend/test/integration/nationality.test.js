import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const economy = await import('../../../shared/economy/index.js');

async function nationalityRows(simulationId) {
  return all(
    `SELECT c.id AS city_id, c.state_id, c.population AS city_population, n.nationality_id, n.population
     FROM simulation_cities c LEFT JOIN simulation_city_population_nationalities n ON n.city_id = c.id WHERE c.simulation_id = ?;`,
    [simulationId]
  );
}

function assertCompositionsMatchPopulation(rows) {
  const byCity = new Map();
  rows.forEach((row) => {
    const entry = byCity.get(row.city_id) ?? { population: row.city_population, sum: 0 };
    entry.sum += Number(row.population ?? 0);
    byCity.set(row.city_id, entry);
  });
  byCity.forEach((entry) => assert.equal(entry.sum, entry.population));
}

test('pocetni sastav: svi stanovnici grada su nacionalnosti zvanicnog vlasnika', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  const record = await getSimulationCityRecord(simulationId, capital.id);
  assert.equal(record.nationalities.entries.length, 1);
  assert.equal(record.nationalities.entries[0].nationalityId, await nationalityOf(severId));
  assert.equal(record.nationalities.homePercent, 100);
  assert.equal(record.nationalities.total, record.city.population);
  const rows = await nationalityRows(simulationId);
  assertCompositionsMatchPopulation(rows);
  for (const row of rows) assert.equal(row.nationality_id, await nationalityOf(row.state_id));
});

test('okupacija ne menja nacionalnost; podrazumijevana shema rodjenih ne prati okupatora', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const [capital] = await all('SELECT id, map_cell FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  const map = await findSimulationMap(simulationId);
  map.holders[map.landCells.findIndex((cell) => Number(cell) === Number(capital.map_cell))] = jugId;
  await saveMapOwnership(map);

  await executeSimulationNextTurn(simulationId);

  const record = await getSimulationCityRecord(simulationId, capital.id);
  assert.equal(record.city.stateId, jugId);
  assert.equal(record.city.isOccupied, true);
  assert.ok(record.city.lastBirths > 0);
  const jugNationality = await nationalityOf(jugId);
  assert.equal(record.nationalities.entries.find((entry) => entry.nationalityId === jugNationality), undefined);
  assert.equal(record.nationalities.entries[0].nationalityId, await nationalityOf(severId));
  assert.equal(record.nationalities.total, record.city.population);
});

test('svetska selidba: nezaposleni iz drzave bez poslova sele se u drugu drzavu i zadrzavaju nacionalnost', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget(severId, 100000000);
  const severCities = await all('SELECT id FROM simulation_cities WHERE state_id = ?;', [severId]);
  for (const city of severCities) {
    await cityActions.buildCityFactory(simulationId, city.id, { name: `Kombinat ${city.id}` });
  }
  await run('UPDATE simulation_factories SET xp = ? WHERE simulation_id = ?;', [economy.resolveFactoryLevelThreshold(14), simulationId]);
  const totalBefore = (await all('SELECT SUM(population) AS total FROM simulation_cities WHERE simulation_id = ?;', [simulationId]))[0].total;

  await executeSimulationNextTurn(simulationId);

  const rows = await nationalityRows(simulationId);
  assertCompositionsMatchPopulation(rows);
  const jugNation = await nationalityOf(jugId);
  const jugInSever = rows.filter((row) => row.state_id === severId && row.nationality_id === jugNation)
    .reduce((sum, row) => sum + row.population, 0);
  const cities = await all('SELECT state_id, population, last_births, last_deaths, last_world_migration FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const worldIntoSever = cities.filter((city) => city.state_id === severId).reduce((sum, city) => sum + city.last_world_migration, 0);
  assert.ok(worldIntoSever > 0);
  assert.equal(cities.reduce((sum, city) => sum + city.last_world_migration, 0), 0);
  assert.ok(jugInSever > 0 && jugInSever <= worldIntoSever);
  const natural = cities.reduce((sum, city) => sum + city.last_births - city.last_deaths, 0);
  assert.equal(cities.reduce((sum, city) => sum + city.population, 0), totalBefore + natural);
  const [turn] = await all('SELECT world_migrants FROM simulation_economy_turns WHERE simulation_id = ?;', [simulationId]);
  assert.equal(turn.world_migrants, worldIntoSever);

  const state = await getSimulationStateRecord(simulationId, severId);
  const jugEntry = state.nationalities.entries.find((entry) => entry.nationalityId === jugNation);
  assert.equal(jugEntry.population, jugInSever);
  assert.equal(state.nationalities.total, state.state.population);
  assert.ok(state.nationalities.homePercent < 100);
});
