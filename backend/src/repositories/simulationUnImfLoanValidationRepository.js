import { all } from '../config/database.js';
import { getStateInSimulation, listActiveUnMembershipRows } from './simulationUnSharedRepository.js';

function resolveImfRepaymentPlan(principalAmount, interestPercent, installmentCount) {
  const totalRepayment = principalAmount * (1 + interestPercent / 100);
  return { totalRepayment, installmentAmount: totalRepayment / installmentCount };
}

// Predlagac i korisnik su clanice UN, a ne sam UN entitet (REQ-SW-257, REQ-SW-719).
async function ensureImfLoanParty(simulationId, stateId, label) {
  const stateRow = await getStateInSimulation(simulationId, stateId, { allowUnEntity: true });
  if (!stateRow) throw new Error(`${label} za MMF kredit nije pronadjena.`);
  if (Number(stateRow.is_un_entity ?? 0) === 1) throw new Error(`${label} za MMF kredit ne moze biti sam UN.`);
  // Samo clanice UN traze i dobijaju MMF kredit (REQ-SW-719).
  const members = await listActiveUnMembershipRows(simulationId);
  if (!members.some((row) => Number(row.state_id) === Number(stateId))) {
    throw new Error(`${label} za MMF kredit mora biti clanica UN.`);
  }
  return stateRow;
}

async function findImfLoan(simulationId, loanId) {
  const [loanRow] = await all('SELECT * FROM simulation_un_imf_loans WHERE simulation_id = ? AND id = ?;', [simulationId, loanId]);
  if (!loanRow) throw new Error(`MMF kredit #${loanId} nije pronadjen.`);
  return loanRow;
}

// Rezolucija moze navesti samo predlog koji nije vec u drugoj rezoluciji na glasanju.
async function ensureImfLoanProposalAvailable(simulationId, loanId) {
  const loanRow = await findImfLoan(simulationId, loanId);
  if (loanRow.status !== 'proposed') throw new Error(`MMF kredit #${loanId} nije predlog na cekanju.`);
  if (loanRow.resolution_id !== null) throw new Error(`MMF kredit #${loanId} je vec u rezoluciji koja je na glasanju.`);
  return loanRow;
}

export { ensureImfLoanParty, ensureImfLoanProposalAvailable, findImfLoan, resolveImfRepaymentPlan };
