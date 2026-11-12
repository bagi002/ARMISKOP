import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { ensureImfLoanParty, findImfLoan, resolveImfRepaymentPlan } from './simulationUnImfLoanValidationRepository.js';
import { ensureSimulationExists, findSimulationTimeline } from './simulationUnSharedRepository.js';

// Predlog MMF kredita se samo cuva; novac se isplacuje tek kada ga usvojena rezolucija navede (REQ-SW-257).
async function proposeUnImfLoan(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureImfLoanParty(simulationId, payload.proposerStateId, 'Drzava predlagac');
  await ensureImfLoanParty(simulationId, payload.toStateId, 'Drzava korisnik');

  const timelineRow = await findSimulationTimeline(simulationId);
  const plan = resolveImfRepaymentPlan(payload.principalAmount, payload.interestPercent, payload.installmentCount);

  await run(
    `
      INSERT INTO simulation_un_imf_loans (
        simulation_id, resolution_id, to_state_id, proposer_state_id, principal_amount, interest_percent,
        installment_count, installment_amount, remaining_amount, paid_installments, status, proposed_year, proposed_month
      )
      VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 0, 'proposed', ?, ?);
    `,
    [
      simulationId,
      payload.toStateId,
      payload.proposerStateId,
      payload.principalAmount,
      payload.interestPercent,
      payload.installmentCount,
      plan.installmentAmount,
      plan.totalRepayment,
      timelineRow?.current_year ?? null,
      timelineRow?.current_month ?? null
    ]
  );

  return findSimulationById(simulationId);
}

// Predlagac povlaci predlog dok ga nijedna rezolucija na glasanju ne navodi.
async function withdrawUnImfLoan(simulationId, loanId, proposerStateId) {
  await ensureSimulationExists(simulationId);
  const loanRow = await findImfLoan(simulationId, loanId);

  if (loanRow.status !== 'proposed') throw new Error('Povuci se moze samo predlog MMF kredita na cekanju.');
  if (loanRow.resolution_id !== null) throw new Error('Predlog je u rezoluciji koja je na glasanju i ne moze se povuci.');
  if (Number(loanRow.proposer_state_id) !== Number(proposerStateId)) throw new Error('Predlog MMF kredita moze povuci samo drzava predlagac.');

  await run("UPDATE simulation_un_imf_loans SET status = 'withdrawn' WHERE simulation_id = ? AND id = ?;", [simulationId, loanId]);
  return findSimulationById(simulationId);
}

export { proposeUnImfLoan, withdrawUnImfLoan };
