import assert from 'node:assert/strict';
import test from 'node:test';
import { OCCUPATION_EXODUS_RATE, allocateOccupationExodus, allocateStateMigrations } from '../../../shared/economy/index.js';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCities } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { applyTurnEconomyMutations } = await import('../../src/repositories/simulationEconomyTurnRepository.js');

test('iz okupiranog grada 2% stanovnika odlazi u gradove maticne drzave srazmerno velicini', () => {
  const result = allocateOccupationExodus([
    { stateId: 2, population: 10000, isOccupied: true, homeStateId: 1 },
    { stateId: 1, population: 30000, isOccupied: false, homeStateId: 1 },
    { stateId: 1, population: 10000, isOccupied: false, homeStateId: 1 },
    { stateId: 2, population: 20000, isOccupied: false, homeStateId: 2 }
  ]);
  assert.equal(OCCUPATION_EXODUS_RATE, 0.02);
  assert.deepEqual(result.map((entry) => entry.emigrants), [200, 0, 0, 0]);
  assert.deepEqual(result.map((entry) => entry.immigrants), [0, 150, 50, 0]);
});

test('bez preostalih gradova maticne drzave niko ne odlazi; okupiran grad nije u migraciji po nezaposlenosti', () => {
  const alone = allocateOccupationExodus([
    { stateId: 2, population: 10000, isOccupied: true, homeStateId: 1 },
    { stateId: 2, population: 20000, isOccupied: false, homeStateId: 2 }
  ]);
  assert.ok(alone.every((entry) => entry.emigrants === 0 && entry.immigrants === 0));
  const byUnemployment = allocateStateMigrations([
    { stateId: 2, population: 10000, unemployed: 9000, isOccupied: true },
    { stateId: 2, population: 10000, unemployed: 0 }
  ]);
  assert.ok(byUnemployment.every((entry) => entry.net === 0));
});

test('potez: okupiran grad gubi 2% stanovnika, a oni stizu u gradove branioca', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const [capital] = await all('SELECT id, map_cell, population FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  const map = await findSimulationMap(simulationId);
  map.holders[map.landCells.findIndex((cell) => Number(cell) === Number(capital.map_cell))] = jugId;
  await saveMapOwnership(map);
  await syncSimulationCities(simulationId);

  await applyTurnEconomyMutations(simulationId, 1);

  const [occupied] = await all('SELECT last_migration FROM simulation_cities WHERE id = ?;', [capital.id]);
  const severCities = await all('SELECT last_migration FROM simulation_cities WHERE state_id = ?;', [severId]);
  const exodus = Math.floor(Number(capital.population) * OCCUPATION_EXODUS_RATE);
  assert.equal(Number(occupied.last_migration), -exodus);
  assert.equal(severCities.reduce((sum, row) => sum + Number(row.last_migration), 0), exodus);
});
