import { netSharedExpenses, splitIncomeByShares } from '../../../../shared/economy/index.js';
import { loadBudgetShares, loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { resolveMinistryPotKey } from './ministryPlannerInput.js';

// Ministar ulaze cim prilivi poteza stignu u kasu (REQ-SW-312), pa pregled u UI-u racuna sa kasom posle priliva:
// sadasnje stanje + deo ocekivanog prihoda (bez doprinosa konfederaciji, REQ-SW-739) koji pripada kasi ministarstva.
async function projectMinistryInput(simulation, stateId, ministry, input) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return { ...input, potNow: input.pot, potIncoming: 0 };
  const forecast = await loadStateBudgetForecast(simulation, stateId, await loadStateTurnIncomes(simulation.id));
  const potKey = resolveMinistryPotKey(ministry);
  const { expectedIncome } = netSharedExpenses(forecast.obligationItems, forecast.expectedIncome);
  const incoming = Math.max(0, splitIncomeByShares(expectedIncome, await loadBudgetShares(stateId))[potKey] ?? 0);
  return { ...input, potNow: input.pot, potIncoming: incoming, pot: Math.max(0, balances[potKey] + incoming) };
}

export { projectMinistryInput };
