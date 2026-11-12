import { all, run } from '../config/database.js';
import { ensureImfLoanProposalAvailable, resolveImfRepaymentPlan } from './simulationUnImfLoanValidationRepository.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import { getUnOrganizationInSimulation } from './simulationUnSharedRepository.js';
import { applyUnTreasuryDelta, readUnTreasuryBudget } from './simulationUnTreasuryRepository.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';

// Rezolucija rezervise navedene predloge dok traje glasanje (REQ-SW-257).
async function attachImfLoansToResolution(simulationId, resolutionId, loanIds) {
  for (const loanId of loanIds) {
    await ensureImfLoanProposalAvailable(simulationId, loanId);
    await run('UPDATE simulation_un_imf_loans SET resolution_id = ? WHERE simulation_id = ? AND id = ?;', [resolutionId, simulationId, loanId]);
  }
}

// Odbijena rezolucija vraca predloge na cekanje, pa ih druga rezolucija moze navesti.
async function releaseResolutionImfLoans(simulationId, resolutionId) {
  await run(
    "UPDATE simulation_un_imf_loans SET resolution_id = NULL WHERE simulation_id = ? AND resolution_id = ? AND status = 'proposed';",
    [simulationId, resolutionId]
  );
}

// Kreditni analiticar u vladi korisnika (REQ-SW-308): kamata se umanjuje kada je kredit isplacen.
async function applyBorrowerInterestBonus(loanRow) {
  const bonuses = await loadStateGovernmentBonuses(loanRow.to_state_id);
  const interestPercent = Math.round(scaleByBonus(Number(loanRow.interest_percent), bonuses, 'creditInterest') * 100) / 100;
  if (interestPercent === Number(loanRow.interest_percent)) return;
  const plan = resolveImfRepaymentPlan(Number(loanRow.principal_amount), interestPercent, Number(loanRow.installment_count));
  await run(
    'UPDATE simulation_un_imf_loans SET interest_percent = ?, installment_amount = ?, remaining_amount = ? WHERE id = ?;',
    [interestPercent, plan.installmentAmount, plan.totalRepayment, loanRow.id]
  );
}

// Usvojena rezolucija isplacuje predloge redom; kredit za koji trezor nema dovoljno ostaje neisplacen.
async function disburseResolutionImfLoans(simulationId, resolutionId, timelineRow) {
  const loanRows = await all(
    `SELECT id, to_state_id, principal_amount, interest_percent, installment_count FROM simulation_un_imf_loans
     WHERE simulation_id = ? AND resolution_id = ? AND status = 'proposed' ORDER BY id;`,
    [simulationId, resolutionId]
  );
  if (loanRows.length === 0) return;

  const unStateId = Number((await getUnOrganizationInSimulation(simulationId)).un_state_id);
  for (const loanRow of loanRows) {
    const principal = Number(loanRow.principal_amount);
    if ((await readUnTreasuryBudget(simulationId, unStateId)) < principal) {
      await run("UPDATE simulation_un_imf_loans SET status = 'unfunded' WHERE id = ?;", [loanRow.id]);
      continue;
    }
    await applyUnTreasuryDelta(simulationId, unStateId, -principal);
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE simulation_id = ? AND id = ?;', [
      principal,
      simulationId,
      loanRow.to_state_id
    ]);
    await recordStateIncome(loanRow.to_state_id, STATE_INCOME.IMF_LOAN_RECEIVED, principal);
    await applyBorrowerInterestBonus(loanRow);
    await run("UPDATE simulation_un_imf_loans SET status = 'active', approved_year = ?, approved_month = ? WHERE id = ?;", [
      timelineRow?.current_year ?? null,
      timelineRow?.current_month ?? null,
      loanRow.id
    ]);
  }
}

export { attachImfLoansToResolution, disburseResolutionImfLoans, releaseResolutionImfLoans };
