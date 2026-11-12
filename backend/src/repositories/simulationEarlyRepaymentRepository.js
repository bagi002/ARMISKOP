import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordCreditRepaid } from './diplomacy/diplomacyEventHooks.js';
import { budgetShortageMessage, hasBudgetFor } from './simulationStateBudgetPotRepository.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { applyUnTreasuryDelta } from './simulationUnTreasuryRepository.js';
import { getUnOrganizationInSimulation } from './simulationUnSharedRepository.js';

// Prijevremena otplata (REQ-SW-429): duznik placa cijeli preostali iznos sa ugovorenom kamatom, bez popusta.
// Bez sopstvene transakcije; vraca placeni iznos. Greske su obicne (poruka za GM-a).
async function debitBorrower(simulationId, borrowerId, category, amount) {
  if (!(await hasBudgetFor(borrowerId, category, amount))) throw new Error(budgetShortageMessage(category));
  const result = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;',
    [amount, simulationId, borrowerId, amount]
  );
  if (Number(result.changes ?? 0) !== 1) throw new Error('Duznik nema dovoljno budzeta za otplatu.');
  await recordStateExpense(borrowerId, category, amount);
}

async function repayStateCreditEarly(simulationId, transferId, borrowerId) {
  const [row] = await all(
    `SELECT * FROM simulation_state_budget_transfers WHERE simulation_id = ? AND id = ? AND transfer_mode = 'credit';`,
    [simulationId, transferId]
  );
  if (!row) throw new Error('Kredit nije pronadjen.');
  if (Number(row.to_state_id) !== Number(borrowerId)) throw new Error('Kredit otplacuje samo drzava koja ga je uzela.');
  if (row.status !== 'active' || Number(row.remaining_amount) <= 0) throw new Error('Kredit je vec otplacen.');
  const amount = Number(row.remaining_amount);
  await debitBorrower(simulationId, borrowerId, STATE_EXPENSE.STATE_CREDIT_REPAYMENT, amount);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [amount, simulationId, row.from_state_id]);
  await recordStateIncome(Number(row.from_state_id), STATE_INCOME.STATE_CREDIT_REPAYMENT, amount);
  await run(
    `UPDATE simulation_state_budget_transfers SET remaining_amount = 0, paid_installments = installment_count, status = 'completed'
     WHERE id = ?;`,
    [row.id]
  );
  await recordCreditRepaid(simulationId, row);
  return amount;
}

async function repayImfLoanEarly(simulationId, loanId, borrowerId) {
  const [row] = await all('SELECT * FROM simulation_un_imf_loans WHERE simulation_id = ? AND id = ?;', [simulationId, loanId]);
  if (!row) throw new Error('MMF kredit nije pronadjen.');
  if (Number(row.to_state_id) !== Number(borrowerId)) throw new Error('MMF kredit otplacuje samo drzava korisnik.');
  if (row.status !== 'active' || Number(row.remaining_amount) <= 0) throw new Error('MMF kredit nije aktivan.');
  const amount = Number(row.remaining_amount);
  await debitBorrower(simulationId, borrowerId, STATE_EXPENSE.IMF_LOAN_REPAYMENT, amount);
  const organization = await getUnOrganizationInSimulation(simulationId);
  await applyUnTreasuryDelta(simulationId, Number(organization.un_state_id), amount);
  await run(
    `UPDATE simulation_un_imf_loans SET remaining_amount = 0, paid_installments = installment_count, status = 'completed'
     WHERE id = ?;`,
    [row.id]
  );
  return amount;
}

export { repayImfLoanEarly, repayStateCreditEarly };
