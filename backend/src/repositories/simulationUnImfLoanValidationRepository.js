import { all } from '../config/database.js';
import { ensureActiveUnMember, getStateInSimulation } from './simulationUnSharedRepository.js';

function resolveImfRepaymentPlan(principalAmount, interestPercent, installmentCount) {
  const totalRepayment = principalAmount * (1 + interestPercent / 100);
  const installmentAmount = totalRepayment / installmentCount;

  return {
    totalRepayment,
    installmentAmount
  };
}

async function ensureImfLoanRecipient(simulationId, stateId) {
  await ensureActiveUnMember(simulationId, stateId, 'MMF kredit moze biti odobren samo aktivnoj clanici UN.');
}

async function ensureAdoptedResolutionApproval(simulationId, resolutionId, targetStateId) {
  const [resolutionRow] = await all(
    `
      SELECT
        res.id,
        res.status,
        res.resolution_type,
        res.is_revoked,
        EXISTS (
          SELECT 1
          FROM simulation_un_resolution_rules target_rule
          WHERE target_rule.simulation_id = res.simulation_id
            AND target_rule.resolution_id = res.id
            AND target_rule.target_scope = 'state'
            AND target_rule.target_state_id = ?
        ) AS targets_state,
        EXISTS (
          SELECT 1
          FROM simulation_un_resolution_rules rule
          WHERE rule.simulation_id = res.simulation_id
            AND rule.resolution_id = res.id
        ) AS has_permanent_effects,
        EXISTS (
          SELECT 1
          FROM simulation_un_resolution_supersessions link
          INNER JOIN simulation_un_resolutions transition ON transition.id = link.resolution_id
          WHERE link.simulation_id = res.simulation_id
            AND link.target_resolution_id = res.id
            AND transition.status = 'pending'
        ) AS has_pending_transition
      FROM simulation_un_resolutions res
      WHERE res.simulation_id = ? AND res.id = ?;
    `,
    [targetStateId, simulationId, resolutionId]
  );

  if (!resolutionRow) {
    throw new Error('UN rezolucija za MMF kredit nije pronadjena.');
  }

  if (resolutionRow.status !== 'adopted') {
    throw new Error('MMF kredit moze biti odobren samo usvojenom UN rezolucijom.');
  }

  if (resolutionRow.resolution_type !== 'policy' || Number(resolutionRow.has_permanent_effects ?? 0) !== 1) {
    throw new Error('MMF kredit mora odobriti rezolucija sa trajnim merama koja je na snazi.');
  }

  if (Number(resolutionRow.is_revoked ?? 0) === 1) {
    throw new Error('Rezolucija je stavljena van snage i ne moze odobriti MMF kredit.');
  }

  if (Number(resolutionRow.has_pending_transition ?? 0) === 1) {
    throw new Error('MMF kredit se ne moze otvoriti dok je zamena ili ukidanje izabrane rezolucije na glasanju.');
  }

  if (Number(resolutionRow.targets_state ?? 0) !== 1) {
    throw new Error('Usvojena rezolucija za MMF kredit mora imati pravilo ciljano na izabranu clanicu.');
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
  ensureAdoptedResolutionApproval,
  ensureImfLoanRecipient,
  ensureResolutionNotUsedForImfLoan,
  ensureStateInCrisis,
  resolveImfRepaymentPlan
};
