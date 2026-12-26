import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveGdpPerCapita } from '../../../shared/economy/index.js';
import { createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { findSimulationById } = await import('../../src/repositories/simulationReadRepository.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');

test('BDP po stanovniku je prihod po potezu podeljen brojem stanovnika', () => {
  assert.equal(resolveGdpPerCapita(5000, 2000), 2.5);
  assert.equal(resolveGdpPerCapita(0, 1000), 0);
  assert.equal(resolveGdpPerCapita(1000, 0), null);
  assert.equal(resolveGdpPerCapita(null, 1000), null);
});

test('stranica drzave i spisak drzava prikazuju isti BDP po stanovniku', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const expectedIncome = (await loadStateTurnIncomes(simulationId)).incomes.get(severId).grossIncome;

  const { state } = await getSimulationStateRecord(simulationId, severId);
  assert.ok(state.population > 0);
  assert.equal(state.turnIncome, expectedIncome);
  assert.equal(state.gdpPerCapita, expectedIncome / state.population);
  const { territoryIncome, taxIncome, factoryIncome, confederationIncome } = state.turnIncomeBreakdown;
  assert.equal(territoryIncome + taxIncome + factoryIncome + confederationIncome, expectedIncome);

  const listed = (await findSimulationById(simulationId)).states.find((candidate) => Number(candidate.id) === severId);
  assert.equal(listed.population, state.population);
  assert.equal(listed.turnIncome, expectedIncome);
  assert.equal(listed.gdpPerCapita, state.gdpPerCapita);
});
