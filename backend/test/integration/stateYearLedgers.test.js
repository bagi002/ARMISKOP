import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');

async function book(table, simulationId, stateId, turnNumber, category, amount) {
  await run(
    `INSERT INTO ${table} (simulation_id, state_id, turn_number, category, amount) VALUES (?, ?, ?, ?, ?);`,
    [simulationId, stateId, turnNumber, category, amount]
  );
}

test('ekonomija po godinama: tekuca godina prema istom periodu prosle, prethodna prema celoj godini pre', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  // Potez 5 = 04/2031, potez 4 = 01/2031, potezi 0..3 = 2030 (po 3 meseca).
  await run('UPDATE simulations SET turn_number = 5, current_year = 2031, current_month = 4 WHERE id = ?;', [simulationId]);
  for (const [turnNumber, amount] of [[0, 100], [1, 100], [3, 40], [4, 200], [5, 50]]) {
    await book('simulation_state_turn_incomes', simulationId, severId, turnNumber, 'city_tax', amount);
  }
  await book('simulation_state_turn_expenses', simulationId, severId, 2, 'factory_investment', 300);
  await book('simulation_state_turn_expenses', simulationId, severId, 4, 'factory_investment', 120);

  const { years } = await getStateFinanceRecord(simulationId, severId);
  const [currentIncome, previousIncome] = years.income;
  assert.equal(currentIncome.year, 2031);
  assert.equal(currentIncome.isInProgress, true);
  assert.equal(currentIncome.comparison, 'same_period');
  assert.deepEqual([currentIncome.turnCount, currentIncome.firstTurn, currentIncome.lastTurn], [2, 4, 5]);
  const forecastIncome = Object.values(currentIncome.estimated).reduce((sum, value) => sum + value, 0);
  assert.equal(Math.round(currentIncome.total), Math.round(250 + forecastIncome));
  assert.equal(currentIncome.previousTotal, 200);

  assert.equal(previousIncome.year, 2030);
  assert.equal(previousIncome.isInProgress, false);
  assert.equal(previousIncome.turnCount, 4);
  assert.equal(previousIncome.total, 240);
  assert.equal(previousIncome.previousTotal, null);
  assert.deepEqual(previousIncome.estimated, {});

  const [currentExpense, previousExpense] = years.expense;
  assert.ok(currentExpense.total >= 120);
  assert.equal(currentExpense.previousTotal, 0);
  assert.equal(previousExpense.total, 300);
  assert.equal(previousExpense.groups[0].items[0].key, 'factory_investment');
});

test('evidencija finansija prikazuje samo transfere izabrane države', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const { all } = await import('../../src/config/database.js');
  const rivals = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND id != ? LIMIT 2;', [simulationId, severId]);
  assert.equal(rivals.length, 2);
  const pairs = [[severId, rivals[0].id, 40], [rivals[0].id, severId, 15], [rivals[0].id, rivals[1].id, 99]];
  for (const [from, to, amount] of pairs) {
    await run(
      'INSERT INTO simulation_state_budget_transfers (simulation_id, from_state_id, to_state_id, transfer_mode, principal_amount) VALUES (?, ?, ?, ?, ?);',
      [simulationId, from, to, 'grant', amount]
    );
  }
  const { transfers } = await getStateFinanceRecord(simulationId, severId);
  assert.deepEqual(transfers.map((row) => row.principalAmount).sort((a, b) => a - b), [15, 40]);
});
