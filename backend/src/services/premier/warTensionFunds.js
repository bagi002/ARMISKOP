import { STATE_BUDGET, netSharedExpenses, sumMandatoryByBudget } from '../../../../shared/economy/index.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';

async function loadMilitaryFunds(world) {
  const balances = await loadPotBalances(world.stateId);
  if (!balances) return { balance: 0, mandatory: 0 };
  const simulation = await loadEconomySimulation(world.simulationId);
  const forecast = await loadStateBudgetForecast(simulation, world.stateId, await loadStateTurnIncomes(simulation.id));
  // Doprinos konfederaciji pokriva priliv istog poteza, pa ne opterecuje sadasnje stanje kase (REQ-SW-739).
  const { obligationItems } = netSharedExpenses(forecast.obligationItems, forecast.expectedIncome);
  return { balance: balances[STATE_BUDGET.MILITARY], mandatory: sumMandatoryByBudget(obligationItems)[STATE_BUDGET.MILITARY] };
}

export { loadMilitaryFunds };
