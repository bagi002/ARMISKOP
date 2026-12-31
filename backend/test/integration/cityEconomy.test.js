import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { getSimulationEconomyRecord, getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const actions = await import('../../src/services/simulationCityActionService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const economy = await import('../../../shared/economy/index.js');

test('plan gradova: broj po teritoriji, zbir stanovnika i najveca prestonica', () => {
  const plan = economy.buildCityPlan({ km2: 40000, stateName: 'Sever', names: ['Beograd'] });
  assert.equal(plan.length, 1 + Math.floor(Math.sqrt(10)));
  assert.equal(plan.reduce((sum, city) => sum + city.population, 0), 120000);
  assert.equal(plan[0].name, 'Beograd');
  assert.ok(economy.CITY_NAME_POOL.includes(plan[1].name));
  assert.equal(new Set(plan.map((city) => city.name)).size, plan.length);
  const usedKeys = new Set();
  const first = economy.buildCityPlan({ km2: 40000, stateName: 'A', usedKeys });
  const second = economy.buildCityPlan({ km2: 40000, stateName: 'A', usedKeys });
  assert.ok(second.every((city) => !first.some((other) => other.name === city.name)));
  assert.deepEqual(economy.buildCityPlan({ km2: 40000, stateName: 'Sever' }), economy.buildCityPlan({ km2: 40000, stateName: 'Sever' }));
  assert.ok(plan.slice(1).every((city) => city.population < plan[0].population));
  assert.equal(economy.resolveCityCount(500000), 12);
  assert.equal(economy.resolveCityCount(5000, 1), 1);
});

test('zaposlenost, porez i cena infrastrukture', () => {
  const income = economy.resolveCityIncome(10000, [{ level: 2 }]);
  assert.equal(income.employed, 2250);
  assert.equal(income.taxIncome, 2250 * 2 + 7750);
  assert.equal(income.factoryIncome, 2250 * economy.resolveFactoryWorkerProfit(2));
  const crowded = economy.resolveCityIncome(1000, [{ level: 1 }, { level: 1 }]);
  assert.equal(crowded.employed, 1000);
  assert.equal(economy.resolveInfrastructureInvestmentCost(50, 20000, 1), 2000 * 1.5);
  assert.equal(economy.resolveInfrastructureAttraction(150), 2.25);
});

test('rodjeni se dele po infrastrukturi i zbir je tacan', () => {
  const births = economy.allocateWorldBirths(1000, [
    { population: 10000, infrastructure: 80 },
    { population: 10000, infrastructure: 40 }
  ]);
  assert.equal(births[0] + births[1], 1000);
  assert.equal(births[0], 800);
  const byJobs = economy.allocateWorldBirths(500, [
    { population: 10000, infrastructure: 50, unemploymentPercent: 0 },
    { population: 10000, infrastructure: 50, unemploymentPercent: 100 }
  ]);
  assert.deepEqual(byJobs, [400, 100]);
  assert.equal(economy.resolveEmploymentAttraction(50), 0.625);
  assert.deepEqual(economy.allocateWorldBirths(40, [
    { population: 3000, infrastructure: 0 },
    { population: 1000, infrastructure: 0 }
  ]), [30, 10]);
  assert.equal(economy.resolveWorldBirths(0, 0), 0);
  assert.equal(economy.resolveWorldBirths(10, 0), 1);
});

test('kreiranje simulacije upisuje gradove sa imenima i broj stanovnika drzave', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Prvigrad', '', 'Trecigrad'] });
  const record = await getSimulationEconomyRecord(simulationId);
  const sever = record.states.find((state) => state.name === 'Sever');
  assert.equal(sever.population, 120000);
  assert.equal(sever.capital.name, 'Prvigrad');
  assert.ok(record.cities.some((city) => city.name === 'Trecigrad'));
  assert.equal(new Set(record.cities.map((city) => city.name)).size, record.cities.length);
  const mapRecord = await getSimulationMapRecord(simulationId);
  assert.equal(mapRecord.cities.length, record.cities.length);
});

test('sledeci potez: porez, profit fabrika, smrtnost i rodjenja', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  await actions.buildCityFactory(simulationId, capital.id, { name: 'Celik' });
  await run('UPDATE simulation_factories SET xp = 101 WHERE city_id = ?;', [capital.id]);
  const before = await getSimulationEconomyRecord(simulationId);
  const severBefore = before.states.find((state) => state.id === severId);
  const [budgetBefore] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);

  await executeSimulationNextTurn(simulationId);

  const [budgetAfter] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  const expectedIncome = 2 * 40000 + severBefore.projectedTaxIncome + severBefore.projectedFactoryIncome;
  assert.ok(Math.abs(budgetAfter.starting_budget - budgetBefore.starting_budget - expectedIncome) < 1e-6);
  const after = await getSimulationEconomyRecord(simulationId);
  assert.equal(after.lastTurn.turnNumber, 1);
  assert.equal(after.world.population, before.world.population - after.lastTurn.deaths + after.lastTurn.births);
  assert.equal(after.world.population - before.world.population, Math.round(before.world.population * 0.001));
  const [factory] = await all('SELECT xp, level, last_workers FROM simulation_factories WHERE city_id = ?;', [capital.id]);
  assert.ok(Math.abs(factory.xp - 101 * (1 - economy.FACTORY_XP_DECAY_RATE)) < 1e-9);
  assert.equal(factory.level, 1);
  assert.equal(factory.last_workers, 2250);
});

test('fabrika: nedovoljan budzet, ulaganje XP poena i infrastruktura', async () => {
  const simulationId = await createEconomySimulation();
  const jugId = await stateIdByName(simulationId, 'Jug');
  const severId = await stateIdByName(simulationId, 'Sever');
  const [poorCity] = await all('SELECT id FROM simulation_cities WHERE state_id = ? LIMIT 1;', [jugId]);
  await assert.rejects(actions.buildCityFactory(simulationId, poorCity.id, {}), { code: 'insufficient_budget' });

  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  let record = await actions.buildCityFactory(simulationId, city.id, {});
  const factoryId = record.city.factories[0].id;
  assert.equal(record.city.factories[0].level, 1);
  assert.equal(record.city.factories[0].xpToNextLevel, 100);
  const budgetBefore = record.stateBudget;
  record = await actions.investCityFactory(simulationId, city.id, factoryId, { points: 40 });
  assert.equal(record.city.factories[0].level, 1);
  record = await actions.investCityFactory(simulationId, city.id, factoryId, { points: 60 });
  assert.equal(record.city.factories[0].level, 2);
  assert.equal(record.city.factories[0].capacity, 2250);
  assert.ok(Math.abs(budgetBefore - record.stateBudget - 100 * economy.FACTORY_XP_POINT_COST) < 1e-6);
  await assert.rejects(actions.investCityFactory(simulationId, city.id, factoryId, { points: 0 }), { code: 'invalid_factory_points' });
  const infrastructure = record.city.infrastructure;
  record = await actions.investCityInfrastructure(simulationId, city.id, { points: 5 });
  assert.equal(record.city.infrastructure, infrastructure + 5);
  record = await actions.renameSimulationCity(simulationId, city.id, { name: 'Novo ime' });
  assert.equal(record.city.name, 'Novo ime');
  await assert.rejects(actions.investCityInfrastructure(simulationId, city.id, { points: 5000 }), {
    code: 'infrastructure_points_out_of_range'
  });
});

test('infrastruktura i nivo fabrike nemaju gornju granicu', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  await run('UPDATE simulation_cities SET infrastructure = 99 WHERE id = ?;', [city.id]);
  let record = await actions.investCityInfrastructure(simulationId, city.id, { points: 5 });
  assert.equal(record.city.infrastructure, 104);
  record = await actions.buildCityFactory(simulationId, city.id, {});
  const factoryId = record.city.factories[0].id;
  await run('UPDATE simulation_factories SET xp = ? WHERE id = ?;', [economy.resolveFactoryLevelThreshold(40), factoryId]);
  record = await actions.investCityFactory(simulationId, city.id, factoryId, { points: 4000 });
  assert.equal(record.city.factories[0].level, 41);
  assert.equal(record.city.factories[0].capacity, 1500 + 7.5 * economy.resolveFactoryLevelThreshold(41));
  assert.equal(record.city.factories[0].nextLevelCapacityGain, 750 * 41);
});

test('grad priznat drugoj drzavi (mir) prelazi joj punopravno i gubi status prestonice', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const [capital] = await all('SELECT id, map_cell FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  const [mapRow] = await all('SELECT id, land_cells, holders, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  const landCells = JSON.parse(mapRow.land_cells);
  const holders = JSON.parse(mapRow.holders);
  const officials = JSON.parse(mapRow.officials);
  holders[landCells.indexOf(capital.map_cell)] = jugId;
  officials[landCells.indexOf(capital.map_cell)] = jugId;
  await run('UPDATE simulation_maps SET holders = ?, officials = ? WHERE id = ?;', [JSON.stringify(holders), JSON.stringify(officials), mapRow.id]);

  const record = await getSimulationCityRecord(simulationId, capital.id);
  assert.equal(record.city.stateId, jugId);
  assert.equal(record.city.isCapital, false);
  assert.equal(record.city.isOccupied, false);
  const [newCapital] = await all('SELECT COUNT(*) AS count FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  assert.equal(newCapital.count, 1);
});

test('postojeca simulacija sa mapom automatski dobija gradove', async () => {
  const simulationId = await createEconomySimulation();
  await run('DELETE FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  await run('UPDATE simulation_states SET cities_seeded = 0 WHERE simulation_id = ?;', [simulationId]);
  const record = await getSimulationEconomyRecord(simulationId);
  const sever = record.states.find((state) => state.name === 'Sever');
  assert.ok(economy.CITY_NAME_POOL.includes(sever.capital.name));
  assert.equal(sever.population, 120000);
});
