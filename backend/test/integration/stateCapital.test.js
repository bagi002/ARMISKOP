import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { changeStateCapital } = await import('../../src/services/simulationStateActionService.js');
const { setSimulationCityAsCapital } = await import('../../src/services/simulationCityActionService.js');

async function listCapitalFlags(stateId) {
  return all('SELECT id, is_capital FROM simulation_cities WHERE state_id = ? ORDER BY id;', [stateId]);
}

test('drzava menja glavni grad; stari grad gubi oznaku, a budzet se ne menja', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const before = await listCapitalFlags(severId);
  const oldCapital = before.find((city) => Number(city.is_capital) === 1);
  const newCapital = before.find((city) => Number(city.is_capital) === 0);
  const [{ starting_budget: budgetBefore }] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);

  const record = await changeStateCapital(simulationId, severId, { cityId: newCapital.id });
  const after = await listCapitalFlags(severId);
  const [{ starting_budget: budgetAfter }] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);

  assert.equal(record.state.capital.id, Number(newCapital.id));
  assert.deepEqual(after.filter((city) => Number(city.is_capital) === 1).map((city) => Number(city.id)), [Number(newCapital.id)]);
  assert.equal(Number(after.find((city) => city.id === oldCapital.id).is_capital), 0);
  assert.equal(Number(budgetAfter), Number(budgetBefore));
});

test('glavni grad se moze proglasiti i sa stranice grada', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const candidate = (await listCapitalFlags(severId)).find((city) => Number(city.is_capital) === 0);

  const record = await setSimulationCityAsCapital(simulationId, candidate.id);

  assert.equal(record.city.isCapital, true);
  assert.equal((await listCapitalFlags(severId)).filter((city) => Number(city.is_capital) === 1).length, 1);
  await assert.rejects(setSimulationCityAsCapital(simulationId, candidate.id), { code: 'city_already_capital' });
});

test('grad druge drzave ne moze postati glavni grad', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const [jugCity] = await listCapitalFlags(jugId);

  await assert.rejects(changeStateCapital(simulationId, severId, { cityId: jugCity.id }), { code: 'city_not_in_state' });
  await assert.rejects(changeStateCapital(simulationId, severId, { cityId: 'x' }), /ID grada/);
});
