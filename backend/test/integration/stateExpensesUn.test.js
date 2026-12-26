import assert from 'node:assert/strict';
import test from 'node:test';
import { all, buildWarScenario, createState, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

const { createUnImfLoanRecord, createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
const { applyUnImfLoanRepayments } = await import('../../src/repositories/simulationTurnUnImfLoanMutationsRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');

test('rashodi: rata MMF kredita se knjizi i kartica Ekonomija prikazuje kredit i placanja UN', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const { simulationId, attackerStateId, defenderStateId } = scenario;
  const outsiderId = await createState(simulationId, 'Duznik', 5);
  // REQ-SW-719: MMF kredit dobija samo clanica UN.
  for (const stateId of [attackerStateId, defenderStateId, outsiderId]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [simulationId, stateId]);
  }
  const [organization] = await all('SELECT un_state_id FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  await run('UPDATE simulation_states SET starting_budget = 10000 WHERE id = ?;', [organization.un_state_id]);
  await createUnImfLoanRecord(simulationId, {
    proposerStateId: attackerStateId, toStateId: outsiderId, principalAmount: 2000, interestPercent: 10, installmentCount: 4
  });
  const [loan] = await all('SELECT id FROM simulation_un_imf_loans WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [simulationId]);
  await createUnResolutionRecord(simulationId, { title: 'Pomoc', description: 'Test', proposerStateId: attackerStateId, imfLoanIds: [loan.id] });
  const [resolution] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [simulationId]);
  await voteUnResolutionRecord(simulationId, resolution.id, { voterStateId: defenderStateId, vote: 'yes' });
  await voteUnResolutionRecord(simulationId, resolution.id, { voterStateId: outsiderId, vote: 'yes' }).catch(() => null);

  await applyUnImfLoanRepayments(simulationId);

  const [turn] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  const [expense] = await all(
    "SELECT amount FROM simulation_state_turn_expenses WHERE state_id = ? AND turn_number = ? AND category = 'imf_loan_repayment';",
    [outsiderId, turn.turn_number]
  );
  assert.equal(Number(expense.amount), 550);

  const record = await getStateFinanceRecord(simulationId, outsiderId);
  const [imf] = record.debts.imf;
  assert.equal(imf.status, 'active');
  assert.equal(imf.installmentAmount, 550);
  assert.equal(imf.paidInstallments, 1);
  assert.equal(imf.remainingInstallments, 3);
  assert.equal(imf.remainingAmount, 1650);
  assert.equal(record.un.paid.imfRepaid, 550);
  assert.equal(record.debts.owedSummary.installmentPerTurn, 550);
  assert.ok(record.obligations.items.some((entry) => entry.key === 'imf_loan_repayment' && entry.amount === 550));
  assert.equal(record.expenses.current.categories[0].key, 'imf_loan_repayment');

  const member = await getStateFinanceRecord(simulationId, attackerStateId);
  assert.equal(member.un.isMember, true);
});

test.after(removeTemporaryDatabase);
