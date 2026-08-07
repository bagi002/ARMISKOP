import { all } from '../config/database.js';
import { getStateInSimulation } from './simulationUnSharedRepository.js';

function resolveImfRepaymentPlan(principalAmount, interestPercent, installmentCount) {
  const totalRepayment = principalAmount * (1 + interestPercent / 100);
  const installmentAmount = totalRepayment / installmentCount;

  return {
    totalRepayment,
    installmentAmount
  };
}

async function ensureActiveUnMember(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    throw new Error('MMF kredit moze biti odobren samo aktivnoj clanici UN.');
  }
}

async function ensureAdoptedResolutionApproval(simulationId, resolutionId, targetStateId) {
  const [resolutionRow] = await all(
    `
      SELECT id, status, target_scope, target_state_id
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (!resolutionRow) {
    throw new Error('UN rezolucija za MMF kredit nije pronadjena.');
  }

  if (resolutionRow.status !== 'adopted') {
    throw new Error('MMF kredit moze biti odobren samo usvojenom UN rezolucijom.');
  }

  if (resolutionRow.target_scope !== 'state' || Number(resolutionRow.target_state_id) !== Number(targetStateId)) {
    throw new Error('Usvojena rezolucija za MMF kredit mora biti ciljana na izabranu clanicu.');
  }
}

async function ensureResolutionNotUsedForImfLoan(simulationId, resolutionId) {
  const [existingLoanRow] = await all(
    `
      SELECT id
      FROM simulation_un_imf_loans
      WHERE simulation_id = ? AND resolution_id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (existingLoanRow) {
    throw new Error('Izabrana rezolucija je vec iskoriscena za odobravanje MMF kredita.');
  }
}

async function ensureStateInCrisis(simulationId, stateId) {
  const targetStateRow = await getStateInSimulation(simulationId, stateId);

  if (!targetStateRow) {
    throw new Error('Ciljna drzava za MMF kredit nije pronadjena.');
  }

  const currentBudget = Number(targetStateRow.starting_budget ?? 0);
  const [activeStateCreditRow] = await all(
    `
      SELECT COUNT(*) AS active_credit_count
      FROM simulation_state_budget_transfers
      WHERE simulation_id = ?
        AND to_state_id = ?
        AND transfer_mode = 'credit'
        AND status = 'active'
        AND remaining_amount > 0;
    `,
    [simulationId, stateId]
  );
  const [activeImfLoanRow] = await all(
    `
      SELECT COUNT(*) AS active_imf_loan_count
      FROM simulation_un_imf_loans
      WHERE simulation_id = ?
        AND to_state_id = ?
        AND status = 'active'
        AND remaining_amount > 0;
    `,
    [simulationId, stateId]
  );

  const activeStateCreditCount = Number(activeStateCreditRow?.active_credit_count ?? 0);
  const activeImfLoanCount = Number(activeImfLoanRow?.active_imf_loan_count ?? 0);
  const isInCrisis = currentBudget <= 0 || activeStateCreditCount > 0 || activeImfLoanCount > 0;

  if (!isInCrisis) {
    throw new Error('MMF kredit moze biti odobren samo drzavi u krizi (budzet <= 0 ili aktivna zaduzenja).');
  }
}

export {
  ensureActiveUnMember,
  ensureAdoptedResolutionApproval,
  ensureResolutionNotUsedForImfLoan,
  ensureStateInCrisis,
  resolveImfRepaymentPlan
};
