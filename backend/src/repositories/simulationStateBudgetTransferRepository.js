import { all, run } from '../config/database.js';
import { recordGrantRelation } from './diplomacy/diplomacyEventHooks.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { findSimulationById } from './simulationRepository.js';
import { ensureSimulationExists, getStateInSimulation } from './simulationStateSharedRepository.js';
import { ensureNoUnFinancialSanctions } from './simulationUnMeasureEnforcementRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { budgetShortageMessage, hasBudgetFor } from './simulationStateBudgetPotRepository.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from './simulationGovernmentBonusRepository.js';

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

async function applyTransferBudgets(simulationId, fromStateId, toStateId, amount, mode) {
  if (!(await hasBudgetFor(fromStateId, STATE_EXPENSE.BUDGET_TRANSFER, amount))) {
    throw new Error(budgetShortageMessage(STATE_EXPENSE.BUDGET_TRANSFER));
  }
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
  await recordStateExpense(fromStateId, STATE_EXPENSE.BUDGET_TRANSFER, amount);

  await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget + ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [amount, simulationId, toStateId]
  );
  await recordStateIncome(toStateId, mode === 'credit' ? STATE_INCOME.STATE_CREDIT_RECEIVED : STATE_INCOME.BUDGET_TRANSFER, amount);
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

// Kreditni analiticar u vladi primaoca (REQ-SW-308) umanjuje ugovorenu kamatu pri nastanku kredita.
async function insertCreditTransferRecord(simulationId, payload) {
  const interestPercent = Math.round(
    scaleByBonus(payload.interestPercent, await loadStateGovernmentBonuses(payload.toStateId), 'creditInterest') * 100
  ) / 100;
  const repaymentPlan = resolveCreditRepaymentPlan(payload.amount, interestPercent, payload.installmentCount);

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
      interestPercent,
      payload.installmentCount,
      repaymentPlan.installmentAmount,
      repaymentPlan.totalRepaymentAmount
    ]
  );
}

// Transfer bez sopstvene transakcije (npr. izvrsilac odluke o kreditu, REQ-SW-427, REQ-SW-428).
async function applyStateBudgetTransfer(simulationId, payload) {
  await ensureTransferStatesInSimulation(simulationId, payload.fromStateId, payload.toStateId);
  await ensureNoUnFinancialSanctions(simulationId, [payload.fromStateId, payload.toStateId]);
  const [recipient] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [payload.toStateId]);
  await applyTransferBudgets(simulationId, payload.fromStateId, payload.toStateId, payload.amount, payload.mode);

  if (payload.mode === 'credit') {
    await insertCreditTransferRecord(simulationId, payload);
  } else {
    await insertGrantTransferRecord(simulationId, payload);
    await recordGrantRelation(simulationId, payload.fromStateId, payload.toStateId, payload.amount, recipient?.starting_budget);
  }
}

async function createSimulationStateBudgetTransfer(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    await applyStateBudgetTransfer(simulationId, payload);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { applyStateBudgetTransfer, createSimulationStateBudgetTransfer };
