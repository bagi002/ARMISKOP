import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { ensureSimulationExists, getStateInSimulation } from './simulationStateSharedRepository.js';
import { ensureNoUnFinancialSanctions } from './simulationUnMeasureEnforcementRepository.js';

function resolveCreditRepaymentPlan(amount, interestPercent, installmentCount) {
  const totalRepaymentAmount = amount * (1 + interestPercent / 100);
  const installmentAmount = totalRepaymentAmount / installmentCount;

  return {
    totalRepaymentAmount,
    installmentAmount
  };
}

async function ensureTransferStatesInSimulation(simulationId, fromStateId, toStateId) {
  if (fromStateId === toStateId) {
    throw new Error('Drzava posiljalac i primalac ne mogu biti isti.');
  }

  const fromStateRow = await getStateInSimulation(simulationId, fromStateId);

  if (!fromStateRow) {
    throw new Error('Drzava posiljalac nije pronadjena u ovoj simulaciji.');
  }

  const toStateRow = await getStateInSimulation(simulationId, toStateId);

  if (!toStateRow) {
    throw new Error('Drzava primalac nije pronadjena u ovoj simulaciji.');
  }
}

async function applyTransferBudgets(simulationId, fromStateId, toStateId, amount) {
  const debitResult = await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget - ?
      WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;
    `,
    [amount, simulationId, fromStateId, amount]
  );

  if (Number(debitResult.changes ?? 0) !== 1) {
    throw new Error('Drzava posiljalac nema dovoljno budzeta za trazeni transfer.');
  }

  await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget + ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [amount, simulationId, toStateId]
  );
}

async function insertGrantTransferRecord(simulationId, payload) {
  await run(
    `
      INSERT INTO simulation_state_budget_transfers (
        simulation_id,
        from_state_id,
        to_state_id,
        transfer_mode,
        principal_amount,
        interest_percent,
        installment_count,
        installment_amount,
        remaining_amount,
        paid_installments,
        status
      )
      VALUES (?, ?, ?, 'grant', ?, 0, 0, 0, 0, 0, 'completed');
    `,
    [simulationId, payload.fromStateId, payload.toStateId, payload.amount]
  );
}

async function insertCreditTransferRecord(simulationId, payload) {
  const repaymentPlan = resolveCreditRepaymentPlan(payload.amount, payload.interestPercent, payload.installmentCount);

  await run(
    `
      INSERT INTO simulation_state_budget_transfers (
        simulation_id,
        from_state_id,
        to_state_id,
        transfer_mode,
        principal_amount,
        interest_percent,
        installment_count,
        installment_amount,
        remaining_amount,
        paid_installments,
        status
      )
      VALUES (?, ?, ?, 'credit', ?, ?, ?, ?, ?, 0, 'active');
    `,
    [
      simulationId,
      payload.fromStateId,
      payload.toStateId,
      payload.amount,
      payload.interestPercent,
      payload.installmentCount,
      repaymentPlan.installmentAmount,
      repaymentPlan.totalRepaymentAmount
    ]
  );
}

async function createSimulationStateBudgetTransfer(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    await ensureTransferStatesInSimulation(simulationId, payload.fromStateId, payload.toStateId);
    await ensureNoUnFinancialSanctions(simulationId, [payload.fromStateId, payload.toStateId]);
    await applyTransferBudgets(simulationId, payload.fromStateId, payload.toStateId, payload.amount);

    if (payload.mode === 'credit') {
      await insertCreditTransferRecord(simulationId, payload);
    } else {
      await insertGrantTransferRecord(simulationId, payload);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createSimulationStateBudgetTransfer };
