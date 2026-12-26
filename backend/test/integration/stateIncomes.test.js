import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { createSimulationStateBudgetTransfer } = await import('../../src/repositories/simulationStateBudgetTransferRepository.js');
const { recordStateIncome } = await import('../../src/repositories/simulationStateIncomeLedgerRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');
const { buildStateExpenseBreakdown, buildStateExpenseGroups } = await import('../../../shared/economy/stateExpensePolicy.js');
const { buildStateIncomeBreakdown, buildStateIncomeGroups, resolveRegularIncomeAmounts } = await import('../../../shared/economy/stateIncomePolicy.js');

async function incomeMap(stateId, turnNumber) {
  const rows = await all('SELECT category, amount FROM simulation_state_turn_incomes WHERE state_id = ? AND turn_number = ?;', [stateId, turnNumber]);
  return Object.fromEntries(rows.map((row) => [row.category, Number(row.amount)]));
}

test('grupe: rashodi i prihodi se sabiraju po grupama sa udelom, promenom i stavkama', () => {
  const expenseGroups = buildStateExpenseGroups(buildStateExpenseBreakdown(
    { factory_investment: 200, university_upkeep: 100, imf_loan_repayment: 50, state_credit_repayment: 150 },
    { factory_investment: 100, un_tax: 40 }
  ));
  assert.deepEqual(expenseGroups.map((group) => group.key), ['development', 'debt', 'un']);
  assert.equal(expenseGroups[0].amount, 300);
  assert.equal(expenseGroups[0].percent, 60);
  assert.equal(expenseGroups[0].change, 200);
  assert.deepEqual(expenseGroups[0].items.map((item) => item.key), ['factory_investment', 'university_upkeep']);
  assert.equal(expenseGroups[2].amount, 0);
  assert.equal(expenseGroups[2].change, -40);

  const incomeGroups = buildStateIncomeGroups(buildStateIncomeBreakdown({ city_tax: 90, weapon_sale: 10 }, null));
  assert.deepEqual(incomeGroups.map((group) => [group.key, group.amount, group.change]), [['regular', 90, null], ['foreign', 10, null]]);
  assert.deepEqual(
    resolveRegularIncomeAmounts({ territoryIncome: 5, taxIncome: 0, factoryIncome: 7, diasporaIncome: 0, confederationIncome: 0 }),
    { territory_income: 5, factory_profit: 7 }
  );
});

test('prihodi: nepoznata kategorija se odbija, a nula se ne knjizi', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await assert.rejects(() => recordStateIncome(severId, 'nepostojeca', 10));
  await recordStateIncome(severId, 'city_tax', 0);
  assert.deepEqual(await incomeMap(severId, 0), {});
});

test('prihodi: kredit, redovni prihod obracuna i naplata rate idu u knjigu prihoda', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await setStateBudget(severId, 100000000);
  await createSimulationStateBudgetTransfer(simulationId, {
    fromStateId: severId, toStateId: jugId, mode: 'credit', amount: 40000, interestPercent: 10, installmentCount: 4
  });
  assert.equal((await incomeMap(jugId, 0)).state_credit_received, 40000);

  const before = await getStateFinanceRecord(simulationId, severId);
  assert.equal(before.incomes.current.isInProgress, true);
  assert.ok(before.incomes.current.groups.some((group) => group.key === 'regular' && group.amount > 0));
  const expectedRepayment = before.incomeForecast.items.find((item) => item.key === 'state_credit_repayment');
  assert.equal(expectedRepayment.amount, 11000);
  assert.equal(expectedRepayment.isEstimate, false);
  assert.equal(before.incomes.current.estimated.state_credit_repayment, 11000);
  assert.ok(before.incomes.current.categories.some((category) => category.key === 'state_credit_repayment' && category.amount === 11000));
  const upkeepForecast = before.obligations.items.find((item) => item.key === 'army_upkeep')?.amount ?? 0;
  assert.ok(Math.abs(before.armyUpkeep.summary.perTurn - upkeepForecast) < 1e-6);
  assert.equal(before.expenses.current.estimated.army_upkeep ?? 0, upkeepForecast);

  const budgetBefore = Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]))[0].starting_budget);
  await executeSimulationNextTurn(simulationId);
  const budgetAfter = Number((await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]))[0].starting_budget);

  const sever = await incomeMap(severId, 0);
  assert.equal(sever.state_credit_repayment, 11000);
  assert.ok((sever.territory_income ?? 0) + (sever.city_tax ?? 0) + (sever.factory_profit ?? 0) > 0);
  const [expenseRow] = await all('SELECT COALESCE(SUM(amount), 0) AS total FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = 0;', [severId]);
  const booked = Object.values(sever).reduce((sum, amount) => sum + amount, 0);
  const expensesAfterTransfer = Number(expenseRow.total) - 40000;
  assert.ok(Math.abs(booked - expensesAfterTransfer - (budgetAfter - budgetBefore)) < 1e-6);

  const record = await getStateFinanceRecord(simulationId, severId);
  assert.equal(record.incomes.last.turnNumber, 0);
  assert.equal(record.incomes.last.total, booked);
  assert.ok(record.incomes.last.groups.some((group) => group.key === 'foreign' && group.amount === 11000));
});
