import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const cityActions = await import('../src/services/simulationCityActionService.js');
const { getSimulationCityRecord } = await import('../src/services/simulationEconomyService.js');
const { createSimulationArmyRecord } = await import('../src/services/simulationArmyService.js');
const economy = await import('../../shared/economy/index.js');

async function richCities(simulationId) {
  const severId = await stateIdByName(simulationId, 'Sever');
  await run('UPDATE simulation_states SET starting_budget = 10000000 WHERE id = ?;', [severId]);
  const cities = await all('SELECT id, name FROM simulation_cities WHERE state_id = ? ORDER BY id;', [severId]);
  return { severId, cities };
}

test('poredjenje imena ne razlikuje velika/mala slova i visestruke razmake', () => {
  assert.equal(economy.nameKey('  Novi   Sad '), 'novi sad');
  assert.ok(economy.isNameTaken('NOVI sad', ['Beograd', 'Novi Sad']));
  assert.ok(!economy.isNameTaken('Novi Pazar', ['Novi Sad']));
  assert.equal(economy.findDuplicateName(['A', '', 'b', 'a ']), 'a');
  assert.equal(economy.findDuplicateName(['A', '', 'B']), null);
});

test('skup imena fabrika: deterministicki predlog koji preskace zauzeta imena', () => {
  const first = economy.pickDefaultFactoryName('Belograd', 0);
  assert.ok(economy.FACTORY_NAME_POOL.includes(first));
  assert.equal(economy.pickDefaultFactoryName('Belograd', 0), first);
  const second = economy.pickDefaultFactoryName('Belograd', 0, [first.toUpperCase()]);
  assert.notEqual(second, first);
  assert.equal(new Set(economy.FACTORY_NAME_POOL).size, economy.FACTORY_NAME_POOL.length);
  const exhausted = economy.pickDefaultFactoryName('X', 0, economy.FACTORY_NAME_POOL);
  assert.match(exhausted, / 2$/);
});

test('kreiranje simulacije odbija dva grada sa istim imenom', async () => {
  await assert.rejects(createEconomySimulation({ s0: ['Kula'], s1: ['kula'] }), /Dva grada ne mogu imati isto ime/);
});

test('grad se ne moze preimenovati u ime drugog grada, a u svoje moze', async () => {
  const simulationId = await createEconomySimulation();
  const { cities } = await richCities(simulationId);
  const [first, second] = cities;
  await assert.rejects(
    cityActions.renameSimulationCity(simulationId, second.id, { name: ` ${first.name.toUpperCase()} ` }),
    { code: 'city_name_taken' }
  );
  const record = await cityActions.renameSimulationCity(simulationId, first.id, { name: first.name.toLowerCase() });
  assert.equal(record.city.name, first.name.toLowerCase());
});

test('fabrike: jedinstvena imena u simulaciji i automatski predlog imena', async () => {
  const simulationId = await createEconomySimulation();
  const { severId, cities } = await richCities(simulationId);
  const [first, second] = cities;
  const before = await getSimulationCityRecord(simulationId, first.id);
  assert.ok(economy.FACTORY_NAME_POOL.includes(before.suggestedFactoryName));

  let record = await cityActions.buildCityFactory(simulationId, first.id, {});
  assert.equal(record.city.factories[0].name, before.suggestedFactoryName);
  assert.notEqual(record.suggestedFactoryName, before.suggestedFactoryName);

  const [budgetBefore] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  await assert.rejects(
    cityActions.buildCityFactory(simulationId, second.id, { name: before.suggestedFactoryName.toLowerCase() }),
    { code: 'factory_name_taken' }
  );
  const [budgetAfter] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  assert.equal(budgetAfter.starting_budget, budgetBefore.starting_budget);

  record = await cityActions.buildCityFactory(simulationId, second.id, {});
  const names = (await all('SELECT name FROM simulation_factories WHERE simulation_id = ?;', [simulationId])).map((row) => row.name);
  assert.equal(names.length, 2);
  assert.equal(economy.findDuplicateName(names), null);
});

test('preimenovanje fabrike: jedinstveno ime u simulaciji, obavezno, bez troska', async () => {
  const simulationId = await createEconomySimulation();
  const { severId, cities } = await richCities(simulationId);
  const [first, second] = cities;
  const firstRecord = await cityActions.buildCityFactory(simulationId, first.id, { name: 'Celik' });
  const secondRecord = await cityActions.buildCityFactory(simulationId, second.id, { name: 'Tekstil' });
  const celikId = firstRecord.city.factories[0].id;
  const tekstilId = secondRecord.city.factories[0].id;
  const [budgetBefore] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);

  const renamed = await cityActions.renameCityFactory(simulationId, first.id, celikId, { name: '  Novi kombinat ' });
  assert.equal(renamed.city.factories[0].name, 'Novi kombinat');
  await cityActions.renameCityFactory(simulationId, first.id, celikId, { name: 'novi KOMBINAT' });
  await assert.rejects(
    cityActions.renameCityFactory(simulationId, second.id, tekstilId, { name: 'Novi  kombinat' }),
    { code: 'factory_name_taken' }
  );
  await assert.rejects(cityActions.renameCityFactory(simulationId, first.id, celikId, { name: '   ' }), { code: 'factory_name_required' });
  await assert.rejects(cityActions.renameCityFactory(simulationId, second.id, celikId, { name: 'X' }), { code: 'factory_not_found' });

  const [budgetAfter] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  assert.equal(budgetAfter.starting_budget, budgetBefore.starting_budget);
});

test('dve vojske u simulaciji ne mogu imati isti naziv', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await createSimulationArmyRecord(simulationId, { name: 'Prva armija', stateId: severId });
  await assert.rejects(
    createSimulationArmyRecord(simulationId, { name: 'prva  ARMIJA', stateId: jugId }),
    /vec postoji u simulaciji/
  );
  await createSimulationArmyRecord(simulationId, { name: 'Druga armija', stateId: jugId });
  const [row] = await all('SELECT COUNT(*) AS count FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  assert.equal(Number(row.count), 2);
});
