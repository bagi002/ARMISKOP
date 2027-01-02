import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { recordCreditDefault, recordCreditRepaid } from './diplomacy/diplomacyEventHooks.js';

const CREDIT_COMPLETION_EPSILON = 0.000001;

function resolveCreditInstallmentDue(transferRow) {
  const remainingAmount = Number(transferRow.remaining_amount ?? 0);
  const installmentAmount = Number(transferRow.installment_amount ?? 0);

  if (remainingAmount <= 0 || installmentAmount <= 0) {
    return 0;
  }

  return Math.min(remainingAmount, installmentAmount);
}

// Porez, profit i dijaspora ovog poteza knjize se poslije rate, ali pripadaju istom potezu (REQ-SW-362).
function resolvePendingIncome(entry) {
  if (!entry) return 0;
  return Number(entry.taxIncome ?? 0) + Number(entry.factoryIncome ?? 0) + Number(entry.developmentIncome ?? 0)
    + Number(entry.diasporaIncome ?? 0);
}

async function applyCreditInstallmentRepayments(simulationId, incomes = new Map()) {
  const activeCreditRows = await all(
    `
      SELECT
        id,
        from_state_id,
        to_state_id,
        installment_count,
        installment_amount,
        remaining_amount,
        paid_installments
      FROM simulation_state_budget_transfers
      WHERE simulation_id = ?
        AND transfer_mode = 'credit'
        AND status = 'active'
        AND remaining_amount > 0
        AND installment_count > paid_installments
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  for (const transferRow of activeCreditRows) {
    const dueAmount = resolveCreditInstallmentDue(transferRow);

    if (dueAmount <= 0) {
      continue;
    }

    const [borrower] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [transferRow.to_state_id]);
    const available = Number(borrower?.starting_budget ?? 0) + resolvePendingIncome(incomes.get(Number(transferRow.to_state_id)));
    if (available < dueAmount) await recordCreditDefault(simulationId, transferRow);

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [dueAmount, simulationId, transferRow.to_state_id]
    );

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget + ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [dueAmount, simulationId, transferRow.from_state_id]
    );
    await recordStateExpense(transferRow.to_state_id, STATE_EXPENSE.STATE_CREDIT_REPAYMENT, dueAmount);
    await recordStateIncome(transferRow.from_state_id, STATE_INCOME.STATE_CREDIT_REPAYMENT, dueAmount);

    const nextPaidInstallments = Number(transferRow.paid_installments ?? 0) + 1;
    const nextRemainingAmount = Math.max(0, Number(transferRow.remaining_amount ?? 0) - dueAmount);
    const reachedInstallmentLimit = nextPaidInstallments >= Number(transferRow.installment_count ?? 0);
    const isCompleted = reachedInstallmentLimit || nextRemainingAmount <= CREDIT_COMPLETION_EPSILON;

    await run(
      `
        UPDATE simulation_state_budget_transfers
        SET
          remaining_amount = ?,
          paid_installments = ?,
          status = ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [isCompleted ? 0 : nextRemainingAmount, nextPaidInstallments, isCompleted ? 'completed' : 'active', simulationId, transferRow.id]
    );
    if (isCompleted) await recordCreditRepaid(simulationId, transferRow);
  }
}

export { applyCreditInstallmentRepayments };
