import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const economy = await import('../../../shared/economy/index.js');

test('migracije: 2% nezaposlenih iz grada iznad proseka drzave u gradove ispod proseka', () => {
  const result = economy.allocateStateMigrations([
    { stateId: 1, population: 10000, unemployed: 8000 },
    { stateId: 1, population: 10000, unemployed: 1000 },
    { stateId: 1, population: 10000, unemployed: 3000 },
    { stateId: 2, population: 5000, unemployed: 5000 }
  ]);
  assert.equal(result[0].emigrants, 160);
  assert.equal(result[1].immigrants + result[2].immigrants, 160);
  assert.ok(result[1].immigrants > result[2].immigrants);
  assert.equal(result.reduce((sum, entry) => sum + entry.net, 0), 0);
  assert.deepEqual(result[3], { emigrants: 0, immigrants: 0, net: 0 });
});

test('migracije: nema selidbe izmedju drzava ni kad je razlika mala', () => {
  const acrossStates = economy.allocateStateMigrations([
    { stateId: 1, population: 10000, unemployed: 9000 },
    { stateId: 2, population: 10000, unemployed: 0 }
  ]);
  assert.ok(acrossStates.every((entry) => entry.net === 0));
  const smallGap = economy.allocateStateMigrations([
    { stateId: 1, population: 10000, unemployed: 1100 },
    { stateId: 1, population: 10000, unemployed: 1000 }
  ]);
  assert.ok(smallGap.every((entry) => entry.net === 0));
});

test('profit fabrike je srazmeran popunjenosti radnih mesta', () => {
  const planned = economy.resolveFactoryPlannedProfit(3);
  assert.equal(planned, economy.resolveFactoryCapacity(3) * economy.resolveFactoryWorkerProfit(3));
  const workers = Math.round(economy.resolveFactoryCapacity(3) * 0.9);
  assert.ok(Math.abs(economy.resolveFactoryProfit(workers, 3) - planned * 0.9) < 1e-9);
  assert.ok(Math.abs(economy.resolveFactoryStaffingPercent(workers, 3) - 90) < 1e-9);
  const income = economy.resolveCityIncome(2700, [{ level: 3 }]);
  assert.ok(Math.abs(income.factoryIncome - economy.resolveFactoryPlannedProfit(3) * (2700 / 3750)) < 1);
});

test('sledeci potez: stanovnici se sele unutar drzave ka gradu sa poslovima', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const cities = await all('SELECT id, population FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  const [capital, small] = cities;
  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Veliki kombinat' });
  await run('UPDATE simulation_factories SET xp = ? WHERE city_id = ?;', [economy.resolveFactoryLevelThreshold(12), capital.id]);
  const stateBefore = cities.reduce((sum, city) => sum + city.population, 0);
  const smallRecord = await getSimulationCityRecord(simulationId, small.id);
  const expectedEmigrants = Math.floor(smallRecord.city.unemployed * economy.MIGRATION_RATE);

  await executeSimulationNextTurn(simulationId);

  const after = await all(
    'SELECT id, population, last_births, last_deaths, last_migration, last_world_migration FROM simulation_cities WHERE state_id = ?;',
    [severId]
  );
  const byId = new Map(after.map((row) => [row.id, row]));
  const internalOf = (row) => row.last_migration - row.last_world_migration;
  assert.equal(internalOf(byId.get(small.id)), -expectedEmigrants);
  assert.ok(internalOf(byId.get(capital.id)) > 0);
  assert.equal(after.reduce((sum, row) => sum + internalOf(row), 0), 0);
  const stateAfter = after.reduce((sum, row) => sum + row.population, 0);
  const naturalChange = after.reduce((sum, row) => sum + row.last_births - row.last_deaths, 0);
  const worldChange = after.reduce((sum, row) => sum + row.last_world_migration, 0);
  assert.equal(stateAfter, stateBefore + naturalChange + worldChange);
  const [turn] = await all('SELECT migrants FROM simulation_economy_turns WHERE simulation_id = ?;', [simulationId]);
  assert.ok(turn.migrants >= expectedEmigrants);
  const record = await getSimulationCityRecord(simulationId, small.id);
  const smallAfter = byId.get(small.id);
  assert.equal(record.city.lastMigration, smallAfter.last_migration);
  assert.equal(record.city.lastChange, smallAfter.last_births - smallAfter.last_deaths + smallAfter.last_migration);

  const stateRecord = await getSimulationStateRecord(simulationId, severId);
  const stateCity = stateRecord.cities.find((city) => city.id === small.id);
  assert.equal(stateCity.lastChange, record.city.lastChange);
});

test('migracije: grad samo malo iznad proseka (manje od 5 p.p.) ne gubi stanovnike', () => {
  const result = economy.allocateStateMigrations([
    { stateId: 1, population: 10000, unemployed: 1400 },
    { stateId: 1, population: 10000, unemployed: 1000 }
  ]);
  assert.equal(economy.MIGRATION_MIN_GAP_PERCENT, 5);
  assert.ok(result.every((entry) => entry.net === 0));
});
