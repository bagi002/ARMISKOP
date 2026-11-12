import { conflictError } from '../warErrors.js';
import { budgetShortageMessage, hasBudgetFor } from '../../repositories/simulationStateBudgetPotRepository.js';
import { findBudgetArmy } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { loadArmyObligation } from '../../repositories/armyBudget/armyBudgetObligationRepository.js';

const defaultError = (message) => conflictError(message, 'insufficient_budget');

// Vojni izdatak vojske placa se iz njenog budzeta; kupovina mora ostaviti obaveze sledeceg obracuna (REQ-SW-383, REQ-SW-384).
// Bez vojske (ili vojska UN-a) vazi nerasporedjeni dio kase Vojska. obligationOffset su obaveze koje ovaj izdatak
// upravo placa (ranija uplata rata). Vraca opcije za recordStateExpense.
async function ensureMilitaryBudget({
  stateId, armyId = null, category, amount, includeObligations = true, obligationOffset = 0, makeError = defaultError
}) {
  const army = armyId ? await findBudgetArmy(armyId) : null;
  if (!army || army.stateId !== Number(stateId)) {
    if (!(await hasBudgetFor(stateId, category, amount))) throw makeError(budgetShortageMessage(category));
    return { armyId: null };
  }
  const obligations = includeObligations
    ? Math.max(0, (await loadArmyObligation(army.simulationId, army.stateId, army.armyId)).total - (Number(obligationOffset) || 0))
    : 0;
  if (!(await hasBudgetFor(stateId, category, amount, { armyId: army.armyId, reserve: obligations }))) {
    const available = Math.max(0, army.balance - obligations);
    throw makeError(budgetShortageMessage(category, { armyName: army.name, available, obligations }));
  }
  return { armyId: army.armyId };
}

export { ensureMilitaryBudget };
