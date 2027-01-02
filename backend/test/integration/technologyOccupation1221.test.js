import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld } from '../helpers/unificationTestHarness.js';

const { resolvePointsForLevel } = await import('../../../shared/science/index.js');
const { loadTechnology, saveTechnology } = await import('../../src/repositories/science/technologyRepository.js');
const { syncTechnologyOwnership } = await import('../../src/repositories/science/technologyOwnershipRepository.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCities } = await import('../../src/repositories/simulationCitySeedRepository.js');

// Svijet: K je konfederacija bez sopstvenih gradova sa članicom M; A je samostalna država.
const citiesOf = (stateId) => all('SELECT id, map_cell, population FROM simulation_cities WHERE state_id = ? ORDER BY id;', [stateId]);
const industryOf = async (simulationId, ownerId) => (await loadTechnology(simulationId)).get(ownerId)?.industry;

async function give(simulationId, ownerId, level, cityStateId) {
  const population = (await citiesOf(cityStateId)).reduce((sum, city) => sum + Number(city.population), 0);
  await saveTechnology(simulationId, ownerId, 'industry', { points: resolvePointsForLevel(level, population) * 1.001, level });
}

async function occupy(simulationId, cities, holderId) {
  const map = await findSimulationMap(simulationId);
  for (const city of cities) {
    const local = map.landCells.findIndex((cell) => Number(cell) === Number(city.map_cell));
    map.holders[local] = holderId;
  }
  await saveMapOwnership(map);
  await syncSimulationCities(simulationId);
  await syncTechnologyOwnership(simulationId);
}

async function setup(confederationLevel, enemyLevel) {
  const { simulationId, id } = await createWorld();
  await syncTechnologyOwnership(simulationId);
  await give(simulationId, id.K, confederationLevel, id.M);
  await give(simulationId, id.A, enemyLevel, id.A);
  return { simulationId, id };
}

for (const [name, own, enemy] of [['ne gubi nivoe', 7, 2], ['ne dobija nivoe', 2, 7]]) {
  test(`konfederacija koja u ratu okupira prvi grad ${name} (#1221)`, async () => {
    const { simulationId, id } = await setup(own, enemy);
    const before = await industryOf(simulationId, id.K);
    await occupy(simulationId, (await citiesOf(id.A)).slice(0, 1), id.K);
    assert.deepEqual(await industryOf(simulationId, id.K), before);
  });
}

test('ni konfederacija čije su članice potpuno okupirane nije obnovljena država (#1221)', async () => {
  const { simulationId, id } = await setup(7, 2);
  const enemyCities = await citiesOf(id.A);
  await occupy(simulationId, await citiesOf(id.M), id.A);
  const before = await industryOf(simulationId, id.K);
  await occupy(simulationId, enemyCities.slice(0, 1), id.K);
  assert.deepEqual(await industryOf(simulationId, id.K), before);
});
