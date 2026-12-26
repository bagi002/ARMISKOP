import assert from 'node:assert/strict';
import test from 'node:test';
import { removeNationShift } from '../../../shared/government/index.js';
import { createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { insertBudgetCycle, listBudgetCycles, loadLastAppliedBudgetCycle } =
  await import('../../src/repositories/premier/budgetCycleRepository.js');

test('predlozi budzeta ne potiskuju posljednji primijenjeni pomak iz evidencije', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const cycle = { simulationId, stateId, trigger: 'redovni', regular: true, profile: 'balanced' };
  const shares = { military: 50, education: 20, industry: 10, infrastructure: 15, foreign: 5 };
  const decision = { shares, nationShift: { points: 10, cuts: { education: 10 } } };

  assert.equal(await loadLastAppliedBudgetCycle(stateId), null);
  await insertBudgetCycle({ ...cycle, turnNumber: 1, applied: true, decision });
  for (let turnNumber = 2; turnNumber <= 22; turnNumber += 1) {
    await insertBudgetCycle({ ...cycle, turnNumber, applied: false });
  }

  assert.equal((await listBudgetCycles(stateId, 1))[0].applied, false);
  const lastApplied = await loadLastAppliedBudgetCycle(stateId);
  assert.equal(lastApplied.turnNumber, 1);
  assert.deepEqual(removeNationShift(shares, lastApplied), { ...shares, education: 30, infrastructure: 5 });
});
