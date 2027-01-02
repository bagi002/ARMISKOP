import {
  BUDGET_KEYS, resolveExpenseBudget, splitIncomeByShares, sumMandatoryByBudget
} from '../../../../shared/economy/index.js';
import { removeNationShift } from '../../../../shared/government/index.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { loadInsurgency } from '../../repositories/exile/insurgencyRepository.js';
import { loadLastAppliedBudgetCycle } from '../../repositories/premier/budgetCycleRepository.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { eur } from '../defense/defensePlanService.js';
import { loadExpectedIncome } from '../finance/financeForecastService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';

// Finansijska osnova budžeta vlade (REQ-SW-413, REQ-SW-1526): kase, priliv i obaveze. Ista je za redovne vlade i za
// posebna pravila egzila i ustaničke vlade.
function obligationReasons(items, potKey) {
  return items.filter((item) => resolveExpenseBudget(item.key) === potKey && item.amount > 0)
    .sort((left, right) => right.amount - left.amount)
    .map((item) => `${item.label} ${eur(item.amount)}/potez`);
}

// null kad država nema podijeljen budžet; world iz loadPremierWorld.
async function loadBudgetBase(world, cycleTurns, profile) {
  await syncStatePots(world.stateId);
  const balances = await loadPotBalances(world.stateId);
  if (!balances) return null;
  const simulation = await loadEconomySimulation(world.simulationId);
  const turnIncomes = await loadStateTurnIncomes(simulation.id);
  const forecast = await loadStateBudgetForecast(simulation, world.stateId, turnIncomes);
  const expectedIncome = await loadExpectedIncome(simulation, world.stateId, forecast);
  const shares = await loadBudgetShares(world.stateId);
  const mandatoryNext = sumMandatoryByBudget(forecast.obligationItems);
  const incoming = splitIncomeByShares(expectedIncome, shares);
  const previous = await loadLastAppliedBudgetCycle(world.stateId);
  // Predlozi polaze od procenata bez pomaka za svoju naciju (REQ-SW-935).
  const baseShares = removeNationShift(shares, previous);
  // Vlada u egzilu ulaže skoro samo u vojsku (REQ-SW-703), a ustanička u ratu iz ustanka isključivo u vojsku (REQ-SW-883).
  const isExile = (await loadExileJurisdictions(world.simulationId)).exileStateIds.has(Number(world.stateId));
  const isInsurgent = !isExile && (await loadInsurgency(world.simulationId, world.stateId)).uprisingWarActive;
  return {
    cycleTurns, profile, expectedIncome, shares, baseShares, balances, mandatoryNext, turnIncomes, previous, isExile, isInsurgent,
    incoming: splitIncomeByShares(expectedIncome, baseShares),
    obligationItems: forecast.obligationItems,
    obligationReasons: Object.fromEntries(BUDGET_KEYS.map((key) => [key, obligationReasons(forecast.obligationItems, key)])),
    deficitPots: BUDGET_KEYS.filter((key) => balances[key] + Math.max(0, incoming[key]) < mandatoryNext[key])
  };
}

export { loadBudgetBase };
