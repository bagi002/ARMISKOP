import { run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { createSimulationArmy } from './simulationArmyRepository.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureActiveUnMember,
  ensureSimulationExists,
  findSimulationTimeline,
  getStateInSimulation,
  getUnOrganizationInSimulation
} from './simulationUnSharedRepository.js';
import { applyUnTreasuryDelta } from './simulationUnTreasuryRepository.js';
import { budgetShortageMessage, hasBudgetFor } from './simulationStateBudgetPotRepository.js';

async function createUnBudgetTransfer(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const fromStateRow = await getStateInSimulation(simulationId, payload.fromStateId);

  if (!fromStateRow) {
    throw new Error('Clanica za transfer ka UN nije pronadjena.');
  }

  await ensureActiveUnMember(
    simulationId,
    payload.fromStateId,
    'Samo aktivna clanica UN moze izvrsiti transfer ka UN budzetu.'
  );

  const availableBudget = Number(fromStateRow.starting_budget ?? 0);

  if (availableBudget < payload.amount) {
    throw new Error('Clanica nema dovoljno budzeta za transfer ka UN.');
  }
  if (!(await hasBudgetFor(payload.fromStateId, STATE_EXPENSE.UN_CONTRIBUTION, payload.amount))) {
    throw new Error(budgetShortageMessage(STATE_EXPENSE.UN_CONTRIBUTION));
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);

  await run('BEGIN TRANSACTION;');

  try {
    const budgetUpdateResult = await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;
      `,
      [payload.amount, simulationId, payload.fromStateId, payload.amount]
    );

    if (Number(budgetUpdateResult.changes ?? 0) !== 1) {
      throw new Error('Clanica nema dovoljno budzeta za transfer ka UN.');
    }
    await recordStateExpense(payload.fromStateId, STATE_EXPENSE.UN_CONTRIBUTION, payload.amount);

    await applyUnTreasuryDelta(simulationId, Number(unOrganizationRow.un_state_id), payload.amount);

    await run(
      `
        INSERT INTO simulation_un_budget_transfers (
          simulation_id,
          from_state_id,
          amount,
          transfer_type,
          transfer_year,
          transfer_month
        )
        VALUES (?, ?, ?, 'manual', ?, ?);
      `,
      [
        simulationId,
        payload.fromStateId,
        payload.amount,
        timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
        timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month)
      ]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function createUnArmy(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const unOrganizationRow = await getUnOrganizationInSimulation(simulationId);

  return createSimulationArmy(simulationId, {
    name: payload.name,
    stateId: Number(unOrganizationRow.un_state_id)
  });
}

export { createUnArmy, createUnBudgetTransfer };
