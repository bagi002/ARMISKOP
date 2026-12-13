import {
  BUDGET_KEYS, STATE_BUDGET, netSharedExpenses, resolveBudgetLabel, splitIncomeByShares, sumMandatoryByBudget
} from '../../../../shared/economy/index.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { resolveForecastIncome } from './financeForecastService.js';

// Stanje kasa drzave za ministra finansija i saglasnost (REQ-SW-426..429, REQ-SW-439); null bez podijeljenog budzeta.
const BUDGET_LABELS = Object.freeze(Object.fromEntries(BUDGET_KEYS.map((key) => [key, resolveBudgetLabel(key)])));

function activeDebtService(debts) {
  return [...debts.imf, ...debts.creditsTaken].filter((debt) => debt.status === 'active').reduce((sum, debt) => sum + debt.nextInstallment, 0);
}

async function loadFinanceState(simulationId, stateId, turnIncomes = null) {
  await syncStatePots(stateId);
  const balances = await loadPotBalances(stateId);
  if (!balances) return null;
  const simulation = await loadEconomySimulation(simulationId);
  const forecast = await loadStateBudgetForecast(simulation, stateId, turnIncomes ?? await loadStateTurnIncomes(simulation.id));
  const income = await resolveForecastIncome(simulation, stateId, forecast);
  const shares = await loadBudgetShares(stateId);
  // Doprinos konfederaciji je odbitak od priliva, ne obaveza jedne kase (REQ-SW-739).
  const net = netSharedExpenses(forecast.obligationItems, income.expectedIncome);
  const mandatoryNext = sumMandatoryByBudget(net.obligationItems);
  return {
    simulation,
    balances,
    shares,
    mandatoryNext,
    incoming: splitIncomeByShares(net.expectedIncome, shares),
    expectedIncome: income.expectedIncome,
    income,
    debts: forecast.debts,
    debtService: activeDebtService(forecast.debts),
    foreignBalance: balances[STATE_BUDGET.FOREIGN],
    foreignMandatory: Math.max(0, mandatoryNext[STATE_BUDGET.FOREIGN] ?? 0),
    labels: BUDGET_LABELS
  };
}

export { BUDGET_LABELS, loadFinanceState };
