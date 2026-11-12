import { run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { buildUnComplianceBoard } from './simulationUnComplianceRepository.js';
import {
  findSimulationTimeline,
  getUnOrganizationInSimulation,
  listActiveUnMembershipRows
} from './simulationUnSharedRepository.js';
import { applyUnTreasuryDelta } from './simulationUnTreasuryRepository.js';

// Procena iz table nadzora vec ukljucuje umanjenje od Diplomate u vladi (REQ-SW-308).
function resolveTaxAmount(complianceRow) {
  return Number(complianceRow.estimatedTaxAmount ?? 0);
}

function resolveFineAmount(availableBudget, complianceRow) {
  const budgetFine = Number(complianceRow.budgetFine ?? 0);

  if (availableBudget <= 0 || !Number.isFinite(budgetFine) || budgetFine <= 0) {
    return 0;
  }

  return Math.min(availableBudget, budgetFine);
}

async function chargeUnMemberAmount(simulationId, timelineRow, stateId, amount, transferType) {
  await run(
    `
      UPDATE simulation_states
      SET starting_budget = starting_budget - ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [amount, simulationId, stateId]
  );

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
      VALUES (?, ?, ?, ?, ?, ?);
    `,
    [simulationId, stateId, amount, transferType, Number(timelineRow.current_year), Number(timelineRow.current_month)]
  );
  await recordStateExpense(stateId, transferType === 'fine' ? STATE_EXPENSE.UN_FINE : STATE_EXPENSE.UN_TAX, amount);
}

// Svakog poteza clanice placaju UN taksu po vazecim rezolucijama, a clanice
// koje krse obaveze iz rezolucije placaju i novcanu kaznu u UN trezor.
// incomesByState: bruto prihod poteza po drzavi (osnovica procentualne takse).
async function applyUnMemberTaxContributions(simulationId, incomesByState = null) {
  const organizationRow = await getUnOrganizationInSimulation(simulationId);
  const timelineRow = await findSimulationTimeline(simulationId);

  if (!timelineRow) {
    return;
  }

  const memberRows = await listActiveUnMembershipRows(simulationId);
  const complianceRows = await buildUnComplianceBoard(simulationId, memberRows, incomesByState);
  let totalContribution = 0;

  for (const complianceRow of complianceRows) {
    let availableBudget = Number(complianceRow.budget ?? 0);
    const taxAmount = resolveTaxAmount(complianceRow);

    if (taxAmount > 0) {
      await chargeUnMemberAmount(simulationId, timelineRow, complianceRow.stateId, taxAmount, 'tax');
      availableBudget -= taxAmount;
      totalContribution += taxAmount;
    }

    const fineAmount = resolveFineAmount(availableBudget, complianceRow);

    if (fineAmount > 0) {
      await chargeUnMemberAmount(simulationId, timelineRow, complianceRow.stateId, fineAmount, 'fine');
      totalContribution += fineAmount;
    }
  }

  if (totalContribution <= 0) {
    return;
  }

  await applyUnTreasuryDelta(simulationId, Number(organizationRow.un_state_id), totalContribution);
}

export { applyUnMemberTaxContributions };
