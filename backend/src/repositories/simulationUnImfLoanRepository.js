import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureActiveUnMember,
  ensureAdoptedResolutionApproval,
  ensureResolutionNotUsedForImfLoan,
  ensureStateInCrisis,
  resolveImfRepaymentPlan
} from './simulationUnImfLoanValidationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  getUnOrganizationInSimulation
} from './simulationUnSharedRepository.js';

async function createUnImfLoan(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureActiveUnMember(simulationId, payload.toStateId);
  await ensureStateInCrisis(simulationId, payload.toStateId);
  await ensureAdoptedResolutionApproval(simulationId, payload.resolutionId, payload.toStateId);
  await ensureResolutionNotUsedForImfLoan(simulationId, payload.resolutionId);

  const timelineRow = await findSimulationTimeline(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);
  const treasuryBudget = Number(unOrganizationRow.treasury_budget ?? 0);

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
    const treasuryUpdateResult = await run(
      `
        UPDATE simulation_un_organizations
        SET treasury_budget = treasury_budget - ?
        WHERE simulation_id = ?
          AND treasury_budget >= ?;
      `,
      [payload.principalAmount, simulationId, payload.principalAmount]
    );

    if (Number(treasuryUpdateResult.changes ?? 0) !== 1) {
      throw new Error('UN trezor nema dovoljno sredstava za odobrenje MMF kredita.');
    }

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

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createUnImfLoan };
