import { repayImfLoanEarly, repayStateCreditEarly } from '../../repositories/simulationEarlyRepaymentRepository.js';
import { syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { getStateFinanceRecord } from './stateFinanceService.js';

// Prijevremena otplata duga (REQ-SW-429): kind 'state_credit' | 'imf'; bez sopstvene transakcije.
async function repayDebtEarly(simulationId, stateId, kind, debtId) {
  await syncStatePots(stateId);
  try {
    if (kind === 'imf') return await repayImfLoanEarly(simulationId, debtId, stateId);
    return await repayStateCreditEarly(simulationId, debtId, stateId);
  } catch (error) {
    throw conflictError(error.message, 'early_repayment_failed');
  }
}

// GM radnja sa kartice Krediti.
async function repayDebtEarlyRecord(simulationIdValue, stateIdValue, payload = {}) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  const kind = String(payload.kind ?? '');
  if (kind !== 'imf' && kind !== 'state_credit') throw validationError('Prijevremeno se otplaćuje kredit države ili MMF kredit.', 'invalid_debt_kind');
  const debtId = parsePositiveInteger(payload.id, 'ID duga');
  await withTransaction(() => repayDebtEarly(simulation.id, state.id, kind, debtId));
  return getStateFinanceRecord(simulation.id, state.id);
}

export { repayDebtEarly, repayDebtEarlyRecord };
