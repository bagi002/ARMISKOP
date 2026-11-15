import {
  BUDGET_KEYS, STATE_BUDGET, resolveExpenseBudget, splitIncomeByShares, sumMandatoryByBudget
} from '../../../../shared/economy/index.js';
import {
  findDirectiveOption, planMinistry, resolveCycleMandatory, resolveDesiredCap
} from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadDefenseBudgetInput } from '../defense/defenseBudgetInput.js';
import { eur } from '../defense/defensePlanService.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { loadExpectedIncome } from '../finance/financeForecastService.js';

// Predlozi budzeta ministara (REQ-SW-413): obavezno iz obaveza, zeljeno iz planera mandata ili zahtjeva vojski.
const MINISTRY_OF_POT = Object.freeze({
  [STATE_BUDGET.INDUSTRY]: 'industry',
  [STATE_BUDGET.INFRASTRUCTURE]: 'infrastructure',
  [STATE_BUDGET.EDUCATION]: 'education'
});

function obligationReasons(items, potKey) {
  return items.filter((item) => resolveExpenseBudget(item.key) === potKey && item.amount > 0)
    .sort((left, right) => right.amount - left.amount)
    .map((item) => `${item.label} ${eur(item.amount)}/potez`);
}

async function militaryDesire(world, cap) {
  const input = world ? await loadDefenseBudgetInput(world, 0) : null;
  if (!input?.armies.length) return { desired: 0, reasons: ['Drzava nema vojsku.'] };
  const fill = input.armies.reduce((sum, army) => sum + army.request.fill, 0);
  const growth = input.armies.reduce((sum, army) => sum + army.request.growth, 0);
  return { desired: Math.min(cap, fill + growth), reasons: [`popuna vojski ${eur(fill)}`, `rast vojski ${eur(growth)}`] };
}

function topGoalReasons(plan) {
  const byGoal = new Map();
  plan.actions.forEach((action) => byGoal.set(action.goalLabel ?? action.goal, (byGoal.get(action.goalLabel ?? action.goal) ?? 0) + action.cost));
  return [...byGoal].sort((left, right) => right[1] - left[1]).map(([label, cost]) => `${label} ${eur(cost)}`);
}

async function ministryDesire(ministry, context, stateId, cap, currentIncome) {
  const option = await loadMandateOptionState(stateId, findDirectiveOption(ministry).key, ministry);
  if (!option.enabled) return { desired: currentIncome, reasons: ['bez mandata ministra: zadrzava sadasnji priliv'] };
  const input = await buildMinistryInput(ministry, context, stateId);
  const plan = planMinistry(ministry, { ...input, pot: cap + (input.upkeep ?? 0) }, { ...option.params, enabled: true, budgetSharePercent: 100, reserve: 0, investSurplus: false });
  return { desired: Math.min(cap, plan.spent), reasons: topGoalReasons(plan), invests: option.params?.investSurplus !== false };
}

// Ulaz odluke premijera (planStateBudget) ili null kada drzava nema podijeljen budzet; world iz loadPremierWorld.
async function loadBudgetInput(world, cycleTurns, profile) {
  await syncStatePots(world.stateId);
  const balances = await loadPotBalances(world.stateId);
  if (!balances) return null;
  const simulation = await loadEconomySimulation(world.simulationId);
  const forecast = await loadStateBudgetForecast(simulation, world.stateId, await loadStateTurnIncomes(simulation.id));
  const expectedIncome = await loadExpectedIncome(simulation, world.stateId, forecast);
  const shares = await loadBudgetShares(world.stateId);
  const mandatoryNext = sumMandatoryByBudget(forecast.obligationItems);
  const incoming = splitIncomeByShares(expectedIncome, shares);
  const context = await loadMinistryContext(world.simulationId, 'education');
  const proposals = {};
  for (const key of BUDGET_KEYS) {
    const currentIncome = Math.max(0, incoming[key]) * cycleTurns;
    const cap = resolveDesiredCap(
      resolveCycleMandatory(mandatoryNext[key], balances[key], cycleTurns), currentIncome, Math.max(0, expectedIncome) * cycleTurns
    );
    let desire = { desired: 0, reasons: ['bez ministra spoljnih poslova: samo obaveze'] };
    if (key === STATE_BUDGET.MILITARY) desire = await militaryDesire(world, cap);
    else if (MINISTRY_OF_POT[key]) desire = await ministryDesire(MINISTRY_OF_POT[key], context, world.stateId, cap, currentIncome);
    // Zeljeno pokriva bar tekuce obaveze ciklusa, da priliv ne trosi rezervu kase.
    const running = Math.min(cap, Math.max(0, mandatoryNext[key]) * cycleTurns);
    proposals[key] = {
      desired: Math.max(desire.desired, running),
      invests: Boolean(desire.invests),
      reasons: [...obligationReasons(forecast.obligationItems, key), ...desire.reasons].slice(0, 3)
    };
  }
  const deficitPots = BUDGET_KEYS.filter((key) => balances[key] + Math.max(0, incoming[key]) < mandatoryNext[key]);
  return { cycleTurns, expectedIncome, shares, balances, mandatoryNext, profile, proposals, deficitPots };
}

export { loadBudgetInput };
