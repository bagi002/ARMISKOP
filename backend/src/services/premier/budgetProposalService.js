import {
  BUDGET_KEYS, STATE_BUDGET, resolveExpenseBudget, splitIncomeByShares, sumMandatoryByBudget
} from '../../../../shared/economy/index.js';
import {
  DEFAULT_LABOR_TIGHT_PERCENT, EXILE_INFRASTRUCTURE_SHARE, findDirectiveOption, isLaborTight, planMinistry,
  removeNationShift, resolveCycleMandatory, resolveDesiredCap, resolveFirstUniversityPriority, summarizeLaborMarket
} from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { loadLastAppliedBudgetCycle } from '../../repositories/premier/budgetCycleRepository.js';
import { loadBudgetShares, loadPotBalances, syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { eur } from '../defense/defensePlanService.js';
import { buildMinistryInput, loadMinistryContext } from '../government/ministryPlannerInput.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { loadExpectedIncome } from '../finance/financeForecastService.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { loadInsurgency } from '../../repositories/exile/insurgencyRepository.js';
import { loadBudgetSituation } from './budgetSituationService.js';
import { militaryDesire } from './militaryBudgetDesire.js';
import { adjustConfederationBudgetInput } from './confederationBudgetAdjust.js';
import { applyReclaimBudget } from './reclaimBudgetAdjust.js';
import { foreignDesire } from './foreignBudgetDesire.js';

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

function topGoalReasons(plan) {
  const byGoal = new Map();
  plan.actions.forEach((action) => byGoal.set(action.goalLabel ?? action.goal, (byGoal.get(action.goalLabel ?? action.goal) ?? 0) + action.cost));
  return [...byGoal].sort((left, right) => right[1] - left[1]).map(([label, cost]) => `${label} ${eur(cost)}`);
}

// Stanje kase iznad obaveza ciklusa.
function spareBalance(balance, mandatoryNext, cycleTurns) {
  return Math.max(0, (Number(balance) || 0) - Math.max(0, Number(mandatoryNext) || 0) * cycleTurns);
}

// Kasa sa vecim viskom od 2x zelje ne prima priliv preko zelja — ide ministarstvima koja jos trose (REQ-SW-1121).
function potAlreadyFunded(desired, balance, mandatoryNext, cycleTurns) {
  return spareBalance(balance, mandatoryNext, cycleTurns) > Math.max(desired, 1) * 2;
}

function resolveMinistryInvests(ministry, option, input, plan, alreadyFunded) {
  if (option.params?.investSurplus === false) return false;
  if (plan.idleCash || plan.laborTight || plan.saturated) return false;
  if (alreadyFunded) return false;
  if (ministry === 'industry') {
    const employment = (option.params?.goals ?? []).find((goal) => goal.key === 'employment' && goal.enabled);
    const threshold = Number(employment?.threshold);
    const labor = summarizeLaborMarket(input.cities ?? []);
    if (isLaborTight(labor, Number.isFinite(threshold) ? threshold : DEFAULT_LABOR_TIGHT_PERCENT)) return false;
  }
  return true;
}

// Zelja ministra iz njegovog mandata (stil podesava premijer, REQ-SW-416). Nezaposlenost vise ne prekida zelju
// infrastrukture: premijer je postepeno odmjerava kroz situacione faktore (REQ-SW-715, zamjenjuje prekidac REQ-SW-713).
// Projekat skuplji od gornje granice zelje (npr. univerzitet male republike): ministar trazi novac za najjeftiniji
// projekat, najvise jedan ciklus priliva, i stedi za njega kroz cikluse (REQ-SW-715).
function savingDesire(ministry, input, directive, incomeCycle) {
  if (incomeCycle <= 0) return null;
  const probe = planMinistry(ministry, { ...input, pot: incomeCycle * 4 + (input.upkeep ?? 0) }, directive);
  const cheapest = [...probe.actions].sort((left, right) => left.cost - right.cost)[0];
  if (!cheapest) return null;
  return { desired: Math.min(cheapest.cost, incomeCycle), label: `${cheapest.goalLabel ?? cheapest.goal} ${eur(cheapest.cost)}` };
}

async function ministryDesire(ministry, context, stateId, cap, currentIncome, balance, mandatoryNext, cycleTurns, incomeCycle = 0) {
  const option = await loadMandateOptionState(stateId, findDirectiveOption(ministry).key, ministry);
  // Ulaganje u svoju naciju ne ulazi u zelju: priliv mu dodaje applyNationBudget bez diranja Vojske (REQ-SW-935).
  const input = { ...(await buildMinistryInput(ministry, context, stateId)), nation: null };
  if (!option.enabled) return { desired: currentIncome, reasons: ['bez mandata ministra: zadržava sadašnji priliv'], input };
  const directive = { ...option.params, enabled: true, budgetSharePercent: 100, reserve: 0, investSurplus: false };
  const plan = planMinistry(ministry, { ...input, pot: cap + (input.upkeep ?? 0) }, directive);
  const saving = plan.spent > 0 ? null : savingDesire(ministry, input, directive, incomeCycle);
  // Prvi univerzitet (REQ-SW-736, REQ-SW-758): kasa Obrazovanje ima prednost u ostatku priliva dok ministar ne skupi cijenu.
  const spare = spareBalance(balance, mandatoryNext, cycleTurns);
  const priority = ministry === 'education'
    ? resolveFirstUniversityPriority({ cities: input.cities, directive: option.params, spare })
    : null;
  const wanted = saving ? Math.max(0, saving.desired - (Number(balance) || 0)) : Math.min(cap, plan.spent);
  // Usred stednje zelja je ono sto fali do cilja, a rezerva se ne racuna kao visak koji pokriva zelju.
  const desired = priority ? Math.max(priority.need, saving ? 0 : wanted - spare) : wanted;
  const alreadyFunded = !priority && potAlreadyFunded(desired, balance, mandatoryNext, cycleTurns);
  const invests = resolveMinistryInvests(ministry, option, input, plan, alreadyFunded);
  const reasons = saving ? [`štedi za: ${saving.label}`] : topGoalReasons(plan);
  if (!invests && (plan.laborTight || plan.idleCash)) {
    reasons.unshift(ministry === 'industry'
      ? 'tržište rada zategnuto: priliv viška ide obrazovanju'
      : 'kasa ima zaglavljeni višak: priliv viška ide obrazovanju');
  } else if (plan.saturated) {
    reasons.unshift('gradovi su na racionalnoj granici infrastrukture: samo čuvanje nivoa');
  } else if (alreadyFunded) {
    reasons.unshift('kasa već pokriva želju viškom: bez novog priliva za ulaganje');
  }
  return { desired, reasons, invests, input, priority };
}

// Ulaz odluke premijera (planStateBudget) ili null kada drzava nema podijeljen budzet; world iz loadPremierWorld.
async function loadBudgetInput(world, cycleTurns, profile) {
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
  // Predlozi polaze od procenata bez pomaka za svoju naciju (REQ-SW-935).
  const baseShares = removeNationShift(shares, await loadLastAppliedBudgetCycle(world.stateId));
  const baseIncoming = splitIncomeByShares(expectedIncome, baseShares);
  const context = await loadMinistryContext(world.simulationId, 'education');
  // Vlada u egzilu ulaze skoro samo u vojsku: ostale kase samo obaveze (REQ-SW-703).
  const isExile = (await loadExileJurisdictions(world.simulationId)).exileStateIds.has(Number(world.stateId));
  // Ustanicka vlada u ratu iz ustanka ulaze iskljucivo u vojsku (REQ-SW-883).
  const isInsurgent = !isExile && (await loadInsurgency(world.simulationId, world.stateId)).uprisingWarActive;
  const exileIncome = Math.max(0, expectedIncome) * cycleTurns;
  const proposals = {};
  let armament = null;
  const ministryInputs = {};
  for (const key of BUDGET_KEYS) {
    const currentIncome = Math.max(0, baseIncoming[key]) * cycleTurns;
    const cap = resolveDesiredCap(
      resolveCycleMandatory(mandatoryNext[key], balances[key], cycleTurns), currentIncome, Math.max(0, expectedIncome) * cycleTurns
    );
    let desire = { desired: 0, reasons: ['bez ministra spoljnih poslova: samo obaveze'] };
    if (key === STATE_BUDGET.MILITARY) {
      desire = await militaryDesire(world, cap, balances[key], mandatoryNext[key], cycleTurns);
      armament = desire.armament ?? null;
      // Vlada u egzilu nema sta drugo da gradi: priliv ide u vojsku i prije nego sto je osnuje (REQ-SW-761).
      // Stanje kase se dodaje zelji da ustedjevina ne umanji priliv; Infrastrukturi ostaje najvise cetvrtina.
      if (isExile || isInsurgent) {
        const why = isExile ? 'vlada u egzilu: gerila i priprema ustanka' : 'ustanička vlada: neposredna ratna opasnost, sve u vojsku';
        desire = { desired: Math.max(desire.desired, exileIncome) + Math.max(0, balances[key]), invests: true, reasons: [why, ...desire.reasons] };
      }
    } else if (isExile && key === STATE_BUDGET.INFRASTRUCTURE) {
      // Rast nase nacije u jurisdikciji ide iz kase Infrastruktura (REQ-SW-707).
      desire = { desired: Math.round(exileIncome * EXILE_INFRASTRUCTURE_SHARE), reasons: ['vlada u egzilu: rast naše nacije u gradovima jurisdikcije'] };
    } else if (isExile || isInsurgent) {
      desire = { desired: 0, reasons: [isExile ? 'vlada u egzilu: priliv ide u vojsku' : 'ustanička vlada: priliv ide u vojsku'] };
    } else if (key === STATE_BUDGET.FOREIGN) {
      desire = await foreignDesire(world, cap);
    } else if (MINISTRY_OF_POT[key]) {
      desire = await ministryDesire(
        MINISTRY_OF_POT[key], context, world.stateId, cap, currentIncome, balances[key], mandatoryNext[key], cycleTurns,
        Math.max(0, expectedIncome) * cycleTurns
      );
      ministryInputs[MINISTRY_OF_POT[key]] = desire.input;
    }
    // Zeljeno pokriva bar tekuce obaveze ciklusa, da priliv ne trosi rezervu kase.
    const running = Math.min(cap, Math.max(0, mandatoryNext[key]) * cycleTurns);
    proposals[key] = {
      desired: Math.max(desire.desired, running),
      invests: Boolean(desire.invests),
      priority: desire.priority ?? null,
      reasons: [...obligationReasons(forecast.obligationItems, key), ...desire.reasons].slice(0, 3)
    };
  }
  const deficitPots = BUDGET_KEYS.filter((key) => balances[key] + Math.max(0, incoming[key]) < mandatoryNext[key]);
  const situation = isExile || isInsurgent ? null : await loadBudgetSituation(world, ministryInputs);
  const input = { cycleTurns, expectedIncome, shares, baseShares, balances, mandatoryNext, profile, proposals, deficitPots, situation };
  // KF trosi prema doprinosu clanica; republika slijedi prihvacen budzetski zahtjev KF (Issue #337).
  return adjustConfederationBudgetInput(world, applyReclaimBudget(world, input, armament), context, turnIncomes);
}

export { loadBudgetInput, ministryDesire };
