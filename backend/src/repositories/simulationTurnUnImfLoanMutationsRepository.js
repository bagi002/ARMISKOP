import { all, run } from '../config/database.js';
import { findSimulationTimeline, getUnOrganizationInSimulation } from './simulationUnSharedRepository.js';

const IMF_LOAN_COMPLETION_EPSILON = 0.000001;

function resolveImfInstallmentDue(loanRow) {
  const remainingAmount = Number(loanRow.remaining_amount ?? 0);
  const installmentAmount = Number(loanRow.installment_amount ?? 0);

  if (remainingAmount <= 0 || installmentAmount <= 0) {
    return 0;
  }

  return Math.min(remainingAmount, installmentAmount);
}

async function applyUnImfLoanRepayments(simulationId) {
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);
  const timelineRow = await findSimulationTimeline(simulationId);

  if (!timelineRow) {
    return;
  }

  const activeLoanRows = await all(
    `
      SELECT
        id,
        to_state_id,
        installment_count,
        installment_amount,
        remaining_amount,
        paid_installments
      FROM simulation_un_imf_loans
      WHERE simulation_id = ?
        AND status = 'active'
        AND remaining_amount > 0
        AND installment_count > paid_installments
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  for (const loanRow of activeLoanRows) {
    const dueAmount = resolveImfInstallmentDue(loanRow);

    if (dueAmount <= 0) {
      continue;
    }

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [dueAmount, simulationId, loanRow.to_state_id]
    );

    await run(
      `
        UPDATE simulation_un_organizations
        SET treasury_budget = treasury_budget + ?
        WHERE simulation_id = ?;
      `,
      [dueAmount, simulationId]
    );

    await run(
      `
        INSERT INTO simulation_un_imf_loan_installments (
          simulation_id,
          loan_id,
          amount,
          payment_year,
          payment_month
        )
        VALUES (?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        loanRow.id,
        dueAmount,
        Number(timelineRow.current_year),
        Number(timelineRow.current_month)
      ]
    );

    const nextPaidInstallments = Number(loanRow.paid_installments ?? 0) + 1;
    const nextRemainingAmount = Math.max(0, Number(loanRow.remaining_amount ?? 0) - dueAmount);
    const reachedInstallmentLimit = nextPaidInstallments >= Number(loanRow.installment_count ?? 0);
    const isCompleted = reachedInstallmentLimit || nextRemainingAmount <= IMF_LOAN_COMPLETION_EPSILON;

    await run(
      `
        UPDATE simulation_un_imf_loans
        SET
          remaining_amount = ?,
          paid_installments = ?,
          status = ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [isCompleted ? 0 : nextRemainingAmount, nextPaidInstallments, isCompleted ? 'completed' : 'active', simulationId, loanRow.id]
    );
  }

  await run(
    `
      UPDATE simulation_states
      SET starting_budget = (
        SELECT treasury_budget
        FROM simulation_un_organizations
        WHERE simulation_id = ?
      )
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, simulationId, Number(unOrganizationRow.un_state_id)]
  );
}

export { applyUnImfLoanRepayments };
