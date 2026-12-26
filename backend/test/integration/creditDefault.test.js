import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';

// Rata nije neplacena samo zato sto se porez istog poteza knjizi kasnije (REQ-SW-362).
const { applyCreditInstallmentRepayments } = await import('../../src/repositories/simulationTurnCreditMutationsRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');

async function setup() {
  const id = await createEconomySimulation();
  const lender = await stateIdByName(id, 'Jug');
  const borrower = await stateIdByName(id, 'Sever');
  await setStateBudget(lender, 100000);
  await run(
    `INSERT INTO simulation_state_budget_transfers (simulation_id, from_state_id, to_state_id, transfer_mode, principal_amount,
       interest_percent, installment_count, installment_amount, remaining_amount, paid_installments, status)
     VALUES (?, ?, ?, 'credit', 1000, 8, 12, 90, 1080, 0, 'active');`,
    [id, lender, borrower]
  );
  return { id, lender, borrower };
}

const defaults = async (id) => (await all(
  "SELECT * FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'credit_default';", [id]
)).length;

test('slucaj iz igre: doprinos KF spusti kasu u minus prije poreza, ali porez pokriva ratu', async () => {
  const { id, borrower } = await setup();
  const confederation = Number((await run(
    "INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, 'KF', 0, 0, 1);", [id]
  )).lastID);
  await run(
    'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 50);',
    [id, confederation, borrower]
  );
  await run('UPDATE simulation_states SET territories = 1 WHERE id = ?;', [borrower]);
  await setStateBudget(borrower, 0);
  await executeSimulationNextTurn(id);
  assert.equal(await defaults(id), 0);
  assert.equal((await all('SELECT paid_installments FROM simulation_state_budget_transfers WHERE simulation_id = ?;', [id]))[0].paid_installments, 1);
});

test('kada ni prihod poteza ne pokriva ratu, kazna ostaje', async () => {
  const { id, borrower } = await setup();
  await setStateBudget(borrower, 0);
  await applyCreditInstallmentRepayments(id, new Map([[borrower, { taxIncome: 20, factoryIncome: 10, diasporaIncome: 0 }]]));
  assert.equal(await defaults(id), 1);
});
