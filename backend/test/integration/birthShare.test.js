import assert from 'node:assert/strict';
import test from 'node:test';
import { allocateBirths, raiseBirthShare, resolveBirthShareInvestmentCost } from '../../../shared/economy/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Shema rodjenih i ulaganje (REQ-SW-642).
const { nationalityOf } = await import('../helpers/nationalityTestFactory.js');
const { investCityBirthShare } = await import('../../src/services/nationality/birthShareActionService.js');
const { getSimulationCityRecord } = await import('../../src/services/simulationEconomyService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { loadPotBalances } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');
const { STATE_BUDGET } = await import('../../../shared/economy/index.js');

const sum = (map) => [...map.values()].reduce((total, value) => total + value, 0);

async function setup() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget([severId, jugId], 100000000);
  const [city] = await all('SELECT id, population, map_cell FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  return { simulationId, severId, jugId, city };
}

test('rodjeni: zbir je tacan, 70/20/10 je tacno, a manjina u malom gradu dobija svoj udio', () => {
  const shares = new Map([[1, 70], [2, 20], [3, 10]]);
  assert.deepEqual([...allocateBirths(1000, shares)], [[1, 700], [2, 200], [3, 100]]);
  const totals = [0, 0, 0];
  for (let turn = 0; turn < 1000; turn += 1) {
    const born = allocateBirths(3, shares, { turnNumber: turn, cityId: 17 });
    assert.equal(sum(born), 3);
    born.forEach((count, id) => { totals[id - 1] += count; });
  }
  [2100, 600, 300].forEach((expected, index) => assert.ok(Math.abs(totals[index] - expected) < 20, `${totals}`));
});

test('podizanje udjela: ostali srazmjerno, najvise 100%, cijena samo za dobijeno', () => {
  const raised = raiseBirthShare(new Map([[1, 70], [2, 20], [3, 10]]), 3, 10);
  assert.equal(raised.get(3), 20);
  assert.ok(Math.abs(raised.get(1) / raised.get(2) - 3.5) < 1e-9);
  assert.ok(Math.abs(sum(raised) - 100) < 1e-9);
  assert.deepEqual([...raiseBirthShare(new Map([[1, 40], [2, 60]]), 1, 100)], [[1, 100]]);
  assert.equal(resolveBirthShareInvestmentCost(95, 50000, 100), resolveBirthShareInvestmentCost(95, 50000, 5));
  assert.equal(resolveBirthShareInvestmentCost(100, 50000, 10), 0);
});

test('potez dijeli rodjene po shemi, ne titularnoj vlasnika', async () => {
  const { simulationId, jugId, city } = await setup();
  const jugNation = await nationalityOf(jugId);
  await run('UPDATE simulation_city_birth_shares SET nationality_id = ? WHERE city_id = ?;', [jugNation, city.id]);
  await executeSimulationNextTurn(simulationId);
  const [after] = await all('SELECT last_births FROM simulation_cities WHERE id = ?;', [city.id]);
  const [born] = await all(
    'SELECT population FROM simulation_city_population_nationalities WHERE city_id = ? AND nationality_id = ?;',
    [city.id, jugNation]
  );
  assert.ok(after.last_births > 0);
  assert.ok(born.population >= after.last_births);
});

test('okupator ulaze iz kase infrastrukture u svoju titularnu do 100%', async () => {
  const { simulationId, severId, jugId, city } = await setup();
  const map = await findSimulationMap(simulationId);
  map.holders[map.landCells.findIndex((cell) => Number(cell) === Number(city.map_cell))] = jugId;
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);

  const before = await getSimulationCityRecord(simulationId, city.id);
  assert.equal(before.birthScheme.entries[0].nationalityId, await nationalityOf(severId));
  assert.equal(before.birthScheme.investors.state.nationalityId, await nationalityOf(jugId));
  const pots = await loadPotBalances(jugId);

  const record = await investCityBirthShare(simulationId, city.id, { points: 25 });
  assert.equal(record.birthScheme.investors.state.percent, 25);
  const after = await loadPotBalances(jugId);
  const cost = resolveBirthShareInvestmentCost(0, before.city.population, 25);
  assert.ok(Math.abs(pots[STATE_BUDGET.INFRASTRUCTURE] - after[STATE_BUDGET.INFRASTRUCTURE] - cost) < 1);

  assert.equal((await investCityBirthShare(simulationId, city.id, { points: 100 })).birthScheme.investors.state.percent, 100);
  await assert.rejects(investCityBirthShare(simulationId, city.id, { points: 1 }), { code: 'birth_share_full' });
});

test('bez novca i sa neispravnim poenima nema promjene', async () => {
  const { simulationId, severId, city } = await setup();
  await run('UPDATE simulation_city_birth_shares SET percent = 50 WHERE city_id = ?;', [city.id]);
  await setStateBudget(severId, 0);
  await assert.rejects(investCityBirthShare(simulationId, city.id, { points: 5 }), { code: 'insufficient_budget' });
  await assert.rejects(investCityBirthShare(simulationId, city.id, { points: 101 }), { code: 'invalid_birth_share_points' });
  assert.equal((await all('SELECT percent FROM simulation_city_birth_shares WHERE city_id = ?;', [city.id]))[0].percent, 50);
});
