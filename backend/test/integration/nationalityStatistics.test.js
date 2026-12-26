import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const economy = await import('../../../shared/economy/index.js');
const { buildStateNationalitySnapshots } = await import('../../src/models/simulationNationalityStatisticsModel.js');

function sumValues(record) {
  return Object.values(record ?? {}).reduce((sum, value) => sum + value, 0);
}

test('snimak nacionalnosti: konfederacija sabira sastav clanica', () => {
  const snapshots = buildStateNationalitySnapshots(
    [{ id: 1, is_confederation: 0 }, { id: 2, is_confederation: 0 }, { id: 3, is_confederation: 1 }],
    [
      { state_id: 1, nationality_id: 1, population: 100 },
      { state_id: 1, nationality_id: 2, population: 5 },
      { state_id: 2, nationality_id: 2, population: 50 }
    ],
    [{ confederation_state_id: 3, member_state_id: 1 }, { confederation_state_id: 3, member_state_id: 2 }]
  );
  assert.deepEqual([...snapshots.get(1)], [[1, 100], [2, 5]]);
  assert.deepEqual([...snapshots.get(3)], [[1, 100], [2, 55]]);
});

test('statistika: stanovnistvo drzave po nacionalnosti kroz poteze', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget(severId, 100000000);
  const severCities = await all('SELECT id FROM simulation_cities WHERE state_id = ?;', [severId]);
  for (const city of severCities) {
    await cityActions.buildCityFactory(simulationId, city.id, { name: `Fabrika ${city.id}` });
  }
  await run('UPDATE simulation_factories SET xp = ? WHERE simulation_id = ?;', [economy.resolveFactoryLevelThreshold(14), simulationId]);

  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);

  const severNation = await nationalityOf(severId);
  const jugNation = await nationalityOf(jugId);
  const record = await getSimulationStatisticsRecord(simulationId);
  assert.deepEqual(record.nationalities.map((entry) => entry.id).sort(), [severNation, jugNation].sort());
  const sever = record.states.find((state) => state.id === severId);
  const [first, second] = sever.series;
  assert.equal(sumValues(first.nationalities), first.population);
  assert.equal(first.nationalities[jugNation], undefined);
  assert.equal(sumValues(second.nationalities), second.population);
  assert.ok(second.nationalities[jugNation] > 0);
});
