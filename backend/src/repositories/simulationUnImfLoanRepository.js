import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureAdoptedResolutionApproval,
  ensureImfLoanRecipient,
  ensureResolutionNotUsedForImfLoan,
  ensureStateInCrisis,
  resolveImfRepaymentPlan
} from './simulationUnImfLoanValidationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  getUnOrganizationInSimulation
} from './simulationUnSharedRepository.js';
import { applyUnTreasuryDelta, readUnTreasuryBudget } from './simulationUnTreasuryRepository.js';

async function createUnImfLoan(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureImfLoanRecipient(simulationId, payload.toStateId);
  await ensureStateInCrisis(simulationId, payload.toStateId);
  await ensureAdoptedResolutionApproval(simulationId, payload.resolutionId, payload.toStateId);
  await ensureResolutionNotUsedForImfLoan(simulationId, payload.resolutionId);

  const timelineRow = await findSimulationTimeline(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);
  const treasuryBudget = await readUnTreasuryBudget(simulationId, Number(unOrganizationRow.un_state_id));

  if (treasuryBudget < payload.principalAmount) {
    throw new Error('UN trezor nema dovoljno sredstava za odobrenje MMF kredita.');
  }

  const repaymentPlan = resolveImfRepaymentPlan(
    payload.principalAmount,
    payload.interestPercent,
    payload.installmentCount
  );

  await run('BEGIN TRANSACTION;');

  try {
    await applyUnTreasuryDelta(simulationId, Number(unOrganizationRow.un_state_id), -payload.principalAmount);

    await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget + ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [payload.principalAmount, simulationId, payload.toStateId]
    );

    await run(
      `
        INSERT INTO simulation_un_imf_loans (
          simulation_id,
          resolution_id,
          to_state_id,
          principal_amount,
          interest_percent,
          installment_count,
          installment_amount,
          remaining_amount,
          paid_installments,
          status,
          approved_year,
          approved_month
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?);
      `,
      [
        simulationId,
        payload.resolutionId,
        payload.toStateId,
        payload.principalAmount,
        payload.interestPercent,
        payload.installmentCount,
        repaymentPlan.installmentAmount,
        repaymentPlan.totalRepayment,
        Number(timelineRow?.current_year ?? null),
        Number(timelineRow?.current_month ?? null)
      ]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createUnImfLoan };
