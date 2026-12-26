import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { createSimulationStateBudgetTransfer } = await import('../../src/repositories/simulationStateBudgetTransferRepository.js');
const { recordStateExpense } = await import('../../src/repositories/simulationStateExpenseRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const cityActions = await import('../../src/services/simulationCityActionService.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const { buildStateExpenseBreakdown, groupStateExpenseRows } = await import('../../../shared/economy/stateExpensePolicy.js');

async function expenseMap(stateId, turnNumber) {
  const rows = await all('SELECT category, amount FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = ?;', [stateId, turnNumber]);
  return Object.fromEntries(rows.map((row) => [row.category, Number(row.amount)]));
}

async function firstCity(stateId) {
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id ASC LIMIT 1;', [stateId]);
  return Number(city.id);
}

test('rashodi: raspodela po kategorijama sa udelom i promenom prema prethodnom potezu', () => {
  const breakdown = buildStateExpenseBreakdown(
    { un_tax: 100, factory_investment: 300 },
    { un_tax: 50, peace_tribute: 20 }
  );
  assert.deepEqual(breakdown.map((entry) => entry.key), ['factory_investment', 'un_tax', 'peace_tribute']);
  assert.equal(breakdown[0].percent, 75);
  assert.equal(breakdown[1].change, 50);
  assert.equal(breakdown[2].amount, 0);
  assert.equal(breakdown[2].change, -20);
  assert.equal(buildStateExpenseBreakdown({ un_tax: 10 }, null)[0].change, null);

  const grouped = groupStateExpenseRows([
    { turnNumber: 2, category: 'un_tax', amount: 5 },
    { turnNumber: 2, category: 'un_tax', amount: 7 },
    { turnNumber: 3, category: 'un_fine', amount: 1 }
  ]);
  assert.deepEqual(grouped.get(2), { un_tax: 12 });
  assert.deepEqual(grouped.get(3), { un_fine: 1 });
});

test('rashodi: nepoznata kategorija se odbija, a nula se ne knjizi', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await assert.rejects(() => recordStateExpense(severId, 'nepostojeca', 10));
  await recordStateExpense(severId, 'un_tax', 0);
  assert.deepEqual(await expenseMap(severId, 0), {});
});

test('rashodi: akcije igraca idu u potez u toku, a obracun u potez koji se zatvara', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget(severId, 100000000);
  const severCityId = await firstCity(severId);

  const budgetBefore = Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]))[0].starting_budget);
  await cityActions.buildCityFactory(simulationId, severCityId, {});
  await universityActions.buildCityUniversity(simulationId, severCityId, {});
  await createSimulationStateBudgetTransfer(simulationId, {
    fromStateId: severId, toStateId: jugId, mode: 'credit', amount: 40000, interestPercent: 10, installmentCount: 4
  });
  const budgetAfter = Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]))[0].starting_budget);

  const turnZero = await expenseMap(severId, 0);
  assert.ok(turnZero.factory_investment > 0);
  assert.ok(turnZero.university_investment > 0);
  assert.equal(turnZero.budget_transfer, 40000);
  const recorded = Object.values(turnZero).reduce((sum, amount) => sum + amount, 0);
  assert.ok(Math.abs(recorded - (budgetBefore - budgetAfter)) < 1e-6);

  await executeSimulationNextTurn(simulationId);

  const severClosed = await expenseMap(severId, 0);
  assert.ok(severClosed.university_upkeep > 0);
  assert.equal((await expenseMap(jugId, 0)).state_credit_repayment, 11000);
  assert.deepEqual(await expenseMap(severId, 1), {});
});

test('rashodi: zapis kartice Ekonomija sa potezima, kreditima i procenom obaveza', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget(severId, 100000000);
  await cityActions.buildCityFactory(simulationId, await firstCity(severId), {});
  await createSimulationStateBudgetTransfer(simulationId, {
    fromStateId: severId, toStateId: jugId, mode: 'credit', amount: 40000, interestPercent: 10, installmentCount: 4
  });
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);

  const jug = await getStateFinanceRecord(simulationId, jugId);
  assert.equal(jug.simulation.turnNumber, 2);
  assert.equal(jug.expenses.last.turnNumber, 1);
  assert.equal(jug.expenses.last.hasData, true);
  assert.equal(jug.expenses.last.total, 11000);
  assert.equal(jug.expenses.last.categories[0].change, 0);
  assert.equal(jug.expenses.previous.total, 11000);
  assert.ok(jug.expenses.last.income !== null);
  assert.equal(jug.expenses.current.isInProgress, true);
  assert.equal(jug.debts.creditsTaken.length, 1);
  const [credit] = jug.debts.creditsTaken;
  assert.equal(credit.counterpartName, 'Sever');
  assert.equal(credit.paidInstallments, 2);
  assert.equal(credit.remainingInstallments, 2);
  assert.equal(credit.remainingAmount, 22000);
  assert.equal(jug.debts.owedSummary.installmentPerTurn, 11000);
  assert.ok(jug.obligations.items.some((entry) => entry.key === 'state_credit_repayment' && entry.amount === 11000));
  assert.equal(jug.un.isMember, false);

  const sever = await getStateFinanceRecord(simulationId, severId);
  assert.equal(sever.debts.creditsGiven.length, 1);
  assert.equal(sever.debts.receivableSummary.installmentPerTurn, 11000);
  assert.ok(sever.expenses.previous.categories.some((entry) => entry.key === 'factory_investment'));

  await run('UPDATE simulations SET expense_ledger_since_turn = 1 WHERE id = ?;', [simulationId]);
  const limited = await getStateFinanceRecord(simulationId, jugId);
  assert.equal(limited.expenses.previous.hasData, false);
  assert.equal(limited.expenses.last.categories[0].change, null);
});
