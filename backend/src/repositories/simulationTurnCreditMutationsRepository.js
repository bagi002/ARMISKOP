import { all, run } from '../config/database.js';

const CREDIT_COMPLETION_EPSILON = 0.000001;

function resolveCreditInstallmentDue(transferRow) {
  const remainingAmount = Number(transferRow.remaining_amount ?? 0);
  const installmentAmount = Number(transferRow.installment_amount ?? 0);

  if (remainingAmount <= 0 || installmentAmount <= 0) {
    return 0;
  }

  return Math.min(remainingAmount, installmentAmount);
}

async function applyCreditInstallmentRepayments(simulationId) {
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
  }
}

export { applyCreditInstallmentRepayments };
