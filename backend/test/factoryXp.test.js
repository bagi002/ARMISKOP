import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const { getSimulationFactoriesRecord } = await import('../src/services/simulationFactoryService.js');
const cityActions = await import('../src/services/simulationCityActionService.js');
const { ensureEconomySchema } = await import('../src/config/schemas/economySchema.js');
const economy = await import('../../shared/economy/index.js');

test('XP pragovi nivoa: svaki sledeci nivo trazi 100 x L poena, bez gornje granice', () => {
  assert.equal(economy.resolveFactoryLevel(0), 1);
  assert.equal(economy.resolveFactoryLevel(99.9), 1);
  assert.equal(economy.resolveFactoryLevel(100), 2);
  assert.equal(economy.resolveFactoryLevel(299), 2);
  assert.equal(economy.resolveFactoryLevel(300), 3);
  assert.equal(economy.resolveFactoryLevel(economy.resolveFactoryLevelThreshold(250)), 250);
  assert.equal(economy.resolveFactoryLevel(economy.resolveFactoryLevelThreshold(250) - 1), 249);
  const progress = economy.resolveFactoryProgress(150);
  assert.equal(progress.level, 2);
  assert.equal(progress.xpToNextLevel, 150);
  assert.equal(progress.xpForNextLevel, 200);
  assert.equal(progress.progressPercent, 25);
  assert.equal(progress.xpDecay, 20);
  assert.equal(progress.dropsNextTurn, false);
  assert.equal(economy.resolveFactoryProgress(110).dropsNextTurn, true);
});

test('XP opada svaki potez srazmerno nivou, a nivo 1 nikad ne pada ispod', () => {
  assert.equal(economy.decayFactoryXp(5), 0);
  assert.equal(economy.decayFactoryXp(0), 0);
  assert.equal(economy.decayFactoryXp(350), 320);
  assert.equal(economy.resolveFactoryCapacity(economy.resolveFactoryLevel(350)), 6000);
});

test('radna mesta rastu srazmerno XP-u koji nivo trazi, ne linearno po nivou', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(economy.resolveFactoryCapacity), [1500, 3000, 6000, 10500, 16500]);
  [1, 2, 7, 30].forEach((level) => {
    const xpForLevel = economy.resolveFactoryLevelThreshold(level + 1) - economy.resolveFactoryLevelThreshold(level);
    assert.equal(economy.resolveFactoryCapacityGain(level), economy.FACTORY_WORKERS_PER_XP * xpForLevel);
  });
});

test('stranica fabrika: sve fabrike svih drzava sa gradom, drzavom i zbirom', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await run('UPDATE simulation_states SET starting_budget = 10000000 WHERE id IN (?, ?);', [severId, jugId]);
  const [severCity] = await all('SELECT id FROM simulation_cities WHERE state_id = ? LIMIT 1;', [severId]);
  const [jugCity] = await all('SELECT id FROM simulation_cities WHERE state_id = ? LIMIT 1;', [jugId]);
  await cityActions.buildCityFactory(simulationId, severCity.id, { name: 'Celik' });
  await cityActions.buildCityFactory(simulationId, jugCity.id, { name: 'Tekstil' });

  const record = await getSimulationFactoriesRecord(simulationId);
  assert.equal(record.factories.length, 2);
  assert.deepEqual(record.states.map((state) => state.name), ['Jug', 'Sever']);
  assert.equal(record.summary.factoryCount, 2);
  assert.equal(record.summary.levelTotal, 2);
  assert.ok(record.factories.some((factory) => factory.name === 'Tekstil' && factory.stateId === jugId && factory.cityName));
});

test('migracija: stara fabrika dobija XP praga svog nivoa', async () => {
  const simulationId = await createEconomySimulation();
  const [city] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? LIMIT 1;', [simulationId]);
  await run('ALTER TABLE simulation_factories RENAME TO simulation_factories_xp_backup;');
  await run(`CREATE TABLE simulation_factories (
    id INTEGER PRIMARY KEY AUTOINCREMENT, simulation_id INTEGER NOT NULL, city_id INTEGER NOT NULL, name TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1, condition REAL NOT NULL DEFAULT 100, last_workers INTEGER NOT NULL DEFAULT 0,
    built_turn INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
  try {
    await run('INSERT INTO simulation_factories (simulation_id, city_id, name, level) VALUES (?, ?, ?, 4);', [simulationId, city.id, 'Stara']);
    await ensureEconomySchema(run, all);
    const [factory] = await all('SELECT xp FROM simulation_factories WHERE name = ?;', ['Stara']);
    assert.equal(factory.xp, economy.resolveFactoryLevelThreshold(4));
    assert.equal(economy.resolveFactoryLevel(factory.xp), 4);
  } finally {
    await run('DROP TABLE simulation_factories;');
    await run('ALTER TABLE simulation_factories_xp_backup RENAME TO simulation_factories;');
  }
});
