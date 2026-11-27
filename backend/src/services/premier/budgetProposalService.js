import {
  BUDGET_KEYS, STATE_BUDGET, resolveExpenseBudget, splitIncomeByShares, sumMandatoryByBudget
} from '../../../../shared/economy/index.js';
import {
  DEFAULT_LABOR_SLACK_PERCENT, DEFAULT_LABOR_TIGHT_PERCENT, findDirectiveOption,
  INDUSTRY_DIRECTIVE_POLICY, isLaborSlack, isLaborTight, planMinistry,
  resolveCycleMandatory, resolveDesiredCap, resolveMilitaryDesire, summarizeLaborMarket
} from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadDefenseBudgetInput } from '../defense/defenseBudgetInput.js';
import { eur } from '../defense/defensePlanService.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { loadExpectedIncome } from '../finance/financeForecastService.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { loadSecessionMilitaryPressure } from '../confederation/confederationSecessionMilitaryService.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';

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

async function militaryDesire(world, cap, balance = 0, mandatoryNext = 0, cycleTurns = 1) {
  if (world) {
    const rules = await findMemberRules(world.simulationId, world.stateId);
    if (rules && rules.armyAllowed === false) {
      return { desired: 0, reasons: ['Konfederacija ne dozvoljava vojsku: bez vojnog budzeta.'], invests: false };
    }
  }
  const input = world ? await loadDefenseBudgetInput(world, 0) : null;
  if (!input?.armies.length) return { desired: 0, reasons: ['Drzava nema vojsku.'], invests: false };
  const fill = input.armies.reduce((sum, army) => sum + army.request.fill, 0);
  const growth = input.armies.reduce((sum, army) => sum + army.request.growth, 0);
  const atWar = Boolean(world?.enemies?.size);
  const surplus = Math.max(0, (Number(balance) || 0) - Math.max(0, Number(mandatoryNext) || 0) * cycleTurns);
  const goalBias = world ? await loadStateGoalBias(world.simulationId, world.stateId) : null;
  const secession = world
    ? await loadSecessionMilitaryPressure(world.simulationId, world.stateId)
    : null;
  const resolved = resolveMilitaryDesire({
    fill, growth, atWar, cap, surplus,
    goalLeanFactor: goalBias?.militaryDesireFactor?.() ?? 1,
    secessionDesireFactor: secession?.desireFactor ?? 1
  });
  const reasons = [`popuna vojski ${eur(fill)}`, `rast vojski ${eur(growth)}`];
  if (resolved.boosted) reasons.push('rat: +35% zelje za vojsku');
  if (resolved.secessionBoosted) {
    reasons.push(secession?.anyCombinedBehind
      ? 'separatizam: jaca zelja dok KF+lojalni zaostaju (cilj B)'
      : 'separatizam: jaca zelja dok federalna vojska zaostaje (cilj A)');
  }
  if (resolved.funded) reasons.push('kasa Vojska vec pokriva zelju viskom: bez priliva preko zelja');
  else if (resolved.invests) reasons.push('rat/separatizam: visak priliva moze ici Vojsci');
  return { desired: resolved.desired, reasons, invests: resolved.invests };
}

function topGoalReasons(plan) {
  const byGoal = new Map();
  plan.actions.forEach((action) => byGoal.set(action.goalLabel ?? action.goal, (byGoal.get(action.goalLabel ?? action.goal) ?? 0) + action.cost));
  return [...byGoal].sort((left, right) => right[1] - left[1]).map(([label, cost]) => `${label} ${eur(cost)}`);
}

// Kasa sa vecim viskom od 2x zelje ne prima priliv preko zelja — ide ministarstvima koja jos trose (REQ-SW-532).
function potAlreadyFunded(desired, balance, mandatoryNext, cycleTurns) {
  const surplus = Math.max(0, (Number(balance) || 0) - Math.max(0, Number(mandatoryNext) || 0) * cycleTurns);
  return surplus > Math.max(desired, 1) * 2;
}

function resolveMinistryInvests(ministry, option, input, plan, desired, balance, mandatoryNext, cycleTurns, laborSlack = false) {
  if (option.params?.investSurplus === false) return false;
  if (plan.idleCash || plan.laborTight) return false;
  if (potAlreadyFunded(desired, balance, mandatoryNext, cycleTurns)) return false;
  // Visoka nezaposlenost: infrastruktura ne guta priliv preko zelja — ide industriji (REQ-SW-713).
  if (ministry === 'infrastructure' && laborSlack) return false;
  if (ministry === 'industry') {
    const employment = (option.params?.goals ?? []).find((goal) => goal.key === 'employment' && goal.enabled);
    const threshold = Number(employment?.threshold);
    const labor = summarizeLaborMarket(input.cities ?? []);
    if (isLaborTight(labor, Number.isFinite(threshold) ? threshold : DEFAULT_LABOR_TIGHT_PERCENT)) return false;
  }
  return true;
}

// Pri labavom trzistu: infrastruktura samo cuva nivoe; industrija trazi kasu kao Zaposljavac
// (cak ako mandat jos nije prebacen) — da raspored budzeta ne guta kasu u infrastrukturu (REQ-SW-713).
function resolveDirectiveForDesire(ministry, optionParams, laborSlack) {
  const base = { ...optionParams, enabled: true, budgetSharePercent: 100, reserve: 0, investSurplus: false };
  if (!laborSlack) return base;
  if (ministry === 'infrastructure' && Array.isArray(base.goals)) {
    return {
      ...base,
      style: 'keeper',
      goals: base.goals.map((goal) => (
        goal.key === 'keep_level' ? { ...goal, enabled: true } : { ...goal, enabled: false }
      ))
    };
  }
  if (ministry === 'industry') {
    return { ...INDUSTRY_DIRECTIVE_POLICY.applyStyle(base, 'employer'), budgetSharePercent: 100, reserve: 0, investSurplus: false };
  }
  return base;
}

async function ministryDesire(ministry, context, stateId, cap, currentIncome, balance, mandatoryNext, cycleTurns) {
  const option = await loadMandateOptionState(stateId, findDirectiveOption(ministry).key, ministry);
  if (!option.enabled) return { desired: currentIncome, reasons: ['bez mandata ministra: zadrzava sadasnji priliv'] };
  const input = await buildMinistryInput(ministry, context, stateId);
  const labor = summarizeLaborMarket(input.cities ?? []);
  const laborSlack = isLaborSlack(labor, DEFAULT_LABOR_SLACK_PERCENT);
  const directive = resolveDirectiveForDesire(ministry, option.params, laborSlack);
  const plan = planMinistry(ministry, { ...input, pot: cap + (input.upkeep ?? 0) }, directive);
  const desired = Math.min(cap, plan.spent);
  const invests = resolveMinistryInvests(
    ministry, option, input, plan, desired, balance, mandatoryNext, cycleTurns, laborSlack
  );
  const reasons = topGoalReasons(plan);
  if (!invests && laborSlack && ministry === 'infrastructure') {
    reasons.unshift(`nezaposlenost ${labor.unemploymentPercent.toFixed(1)}%: infrastruktura samo cuva, priliv ide industriji`);
  } else if (!invests && (plan.laborTight || plan.idleCash)) {
    reasons.unshift(ministry === 'industry'
      ? 'trziste rada zategnuto: priliv viska ide obrazovanju'
      : 'kasa ima zaglavljeni visak: priliv viska ide obrazovanju');
  } else if (!invests && potAlreadyFunded(desired, balance, mandatoryNext, cycleTurns)) {
    reasons.unshift('kasa vec pokriva zelju viskom: bez novog priliva za ulaganje');
  }
  return { desired, reasons, invests };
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
  // Vlada u egzilu ulaze skoro samo u vojsku: ostale kase samo obaveze (REQ-SW-703).
  const isExile = (await loadExileJurisdictions(world.simulationId)).exileStateIds.has(Number(world.stateId));
  const proposals = {};
  for (const key of BUDGET_KEYS) {
    const currentIncome = Math.max(0, incoming[key]) * cycleTurns;
    const cap = resolveDesiredCap(
      resolveCycleMandatory(mandatoryNext[key], balances[key], cycleTurns), currentIncome, Math.max(0, expectedIncome) * cycleTurns
    );
    let desire = { desired: 0, reasons: ['bez ministra spoljnih poslova: samo obaveze'] };
    if (key === STATE_BUDGET.MILITARY) {
      desire = await militaryDesire(world, cap, balances[key], mandatoryNext[key], cycleTurns);
    } else if (isExile && key === STATE_BUDGET.INFRASTRUCTURE) {
      // Rast nase nacije u jurisdikciji ide iz kase Infrastruktura (REQ-SW-707).
      desire = { desired: Math.round(cap * 0.3), reasons: ['vlada u egzilu: rast nase nacije u gradovima jurisdikcije'] };
    } else if (isExile) {
      desire = { desired: 0, reasons: ['vlada u egzilu: priliv ide u vojsku'] };
    } else if (MINISTRY_OF_POT[key]) {
      desire = await ministryDesire(
        MINISTRY_OF_POT[key], context, world.stateId, cap, currentIncome, balances[key], mandatoryNext[key], cycleTurns
      );
    }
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
