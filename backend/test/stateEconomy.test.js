import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const { getSimulationStateRecord } = await import('../src/services/simulationStateEconomyService.js');
const { investStateFactories, investStateInfrastructure } = await import('../src/services/simulationStateActionService.js');
const cityActions = await import('../src/services/simulationCityActionService.js');
const economy = await import('../../shared/economy/index.js');

test('stranica drzave: samo njeni gradovi, zbirni pokazatelji i nepostojeca drzava', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const record = await getSimulationStateRecord(simulationId, severId);
  assert.equal(record.state.name, 'Sever');
  assert.equal(record.state.canManage, true);
  assert.ok(record.cities.length > 1);
  assert.ok(record.cities.every((city) => city.stateId === severId));
  assert.equal(record.state.population, 120000);
  assert.equal(record.state.cityCount, record.cities.length);
  assert.equal(record.state.capital.isCapital, true);
  await assert.rejects(getSimulationStateRecord(simulationId, 999999), { code: 'state_not_found' });
});

test('stranica drzave: spisak vojski i zbir naoruzanja po kategorijama', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const addArmy = async (name) => {
    const army = await run('INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, ?);', [simulationId, severId, name]);
    const group = await run('INSERT INTO simulation_army_groups (simulation_id, army_id, name) VALUES (?, ?, ?);', [simulationId, army.lastID, 'G']);
    return { armyId: army.lastID, groupId: group.lastID };
  };
  const addStack = ({ armyId, groupId }, category, quantity) => run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
     VALUES (?, ?, ?, 'T', ?, 30, 30, 30, 100, ?);`,
    [simulationId, armyId, groupId, category, quantity]
  );
  const first = await addArmy('Prva');
  const second = await addArmy('Druga');
  await addStack(first, 'tanks', 4);
  await addStack(second, 'tanks', 2);
  await addStack(second, 'aircraft', 1);

  const record = await getSimulationStateRecord(simulationId, severId);
  assert.deepEqual(record.armies.map((army) => army.name), ['Druga', 'Prva']);
  const unitPoints = (30 + 0.8 * 30 + 0.3 * 30) / 3;
  const tanks = record.armyCategories.find((category) => category.key === 'tanks');
  assert.equal(record.armyCategories.length, 6);
  assert.equal(tanks.quantity, 6);
  assert.ok(Math.abs(tanks.points - 6 * unitPoints) < 1e-6);
  assert.equal(record.armyCategories.find((category) => category.key === 'pvo').quantity, 0);
  assert.ok(Math.abs(record.armyPoints - 7 * unitPoints) < 1e-6);
});

test('grupno ulaganje u infrastrukturu svih gradova: jedna naplata ili nista', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const before = await getSimulationStateRecord(simulationId, severId);
  const cost = before.cities.reduce(
    (sum, city) => sum + economy.resolveInfrastructureInvestmentCost(city.infrastructure, city.population, 3),
    0
  );
  const after = await investStateInfrastructure(simulationId, severId, { points: 3 });
  before.cities.forEach((city) => {
    assert.equal(after.cities.find((item) => item.id === city.id).infrastructure, city.infrastructure + 3);
  });
  assert.ok(Math.abs(after.state.budget - (before.state.budget - cost)) < 1e-6);

  const jugBefore = await all('SELECT id, infrastructure FROM simulation_cities WHERE state_id = ? ORDER BY id;', [jugId]);
  await assert.rejects(investStateInfrastructure(simulationId, jugId, { points: 50 }), { code: 'insufficient_budget' });
  assert.deepEqual(await all('SELECT id, infrastructure FROM simulation_cities WHERE state_id = ? ORDER BY id;', [jugId]), jugBefore);
});

test('stranica drzave prikazuje sve fabrike, a grupno ulaganje daje XP svakoj fabrici', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await run('UPDATE simulation_states SET starting_budget = 10000000 WHERE id = ?;', [severId]);
  await assert.rejects(investStateFactories(simulationId, severId, { points: 10 }), { code: 'state_has_no_factories' });
  const cities = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 2;', [severId]);
  for (const city of cities) await cityActions.buildCityFactory(simulationId, city.id, {});

  const before = await getSimulationStateRecord(simulationId, severId);
  assert.equal(before.factories.length, 2);
  assert.ok(before.factories.every((factory) => factory.stateId === severId && factory.cityName));
  const after = await investStateFactories(simulationId, severId, { points: 150 });
  assert.ok(after.factories.every((factory) => factory.xp === 150 && factory.level === 2));
  assert.equal(after.state.factoryLevelTotal, 4);
  const cost = 2 * economy.resolveFactoryInvestmentCost(150);
  assert.ok(Math.abs(after.state.budget - (before.state.budget - cost)) < 1e-6);
});
