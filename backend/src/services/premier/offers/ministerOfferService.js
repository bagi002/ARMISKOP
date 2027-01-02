import { BUDGET_KEYS, STATE_BUDGET } from '../../../../../shared/economy/index.js';
import { resolveDevelopmentCompanyIncome } from '../../../../../shared/economy/developmentCompanyPolicy.js';
import { resolveCityIncome } from '../../../../../shared/economy/employmentPolicy.js';
import { resolveBirthWeight } from '../../../../../shared/economy/populationPolicy.js';
import { resolveExpectedGraduates } from '../../../../../shared/education/universityPolicy.js';
import {
  DEFAULT_LABOR_TIGHT_PERCENT, findDirectiveOption, isLaborTight, resolveFirstUniversityPriority, summarizeLaborMarket
} from '../../../../../shared/government/index.js';
import {
  EMPTY_OFFER, VALUE_RATES, assessThreats, planDefenseOffer, planEducationOffer, planForeignOffer, planIndustryOffer, planInfrastructureOffer, resolveDiscount, skipSpent
} from '../../../../../shared/government/offers/index.js';
import { ARMY_UPKEEP_RATE_PER_TURN } from '../../../../../shared/weapons/armyReadinessPolicy.js';
import { resolvePreparationArmyNeed } from '../../../../../shared/confederation/index.js';
import { findMemberRules } from '../../../repositories/confederation/confederationRulesRepository.js';
import { loadMandateOptionState } from '../../../repositories/government/mandateRepository.js';
import { loadLastAppliedBudgetCycle } from '../../../repositories/premier/budgetCycleRepository.js';
import { loadStateGoalBias } from '../../government/nationalGoalBiasService.js';
import { loadPreparationArmy } from '../../confederation/secessionArmyService.js';
import { buildMinistryInput } from '../../government/ministryPlannerInput.js';
import { loadGoalExileNames } from './goalExileService.js';

// Ponude svih ministara za jedan budžet (REQ-SW-1523..1525).
const CIVIL = Object.freeze({
  [STATE_BUDGET.INDUSTRY]: 'industry', [STATE_BUDGET.INFRASTRUCTURE]: 'infrastructure', [STATE_BUDGET.EDUCATION]: 'education'
});
const EXILE_SUPPORT_SHARE = 0.05;

// Gradovi sa svime što ponude trebaju: fabrike, univerziteti i cijena infrastrukture.
async function loadOfferCities(context, stateId) {
  const industry = await buildMinistryInput('industry', context, stateId);
  const infrastructure = await buildMinistryInput('infrastructure', context, stateId);
  const education = await buildMinistryInput('education', context, stateId);
  const costFactors = new Map(infrastructure.cities.map((city) => [city.id, city.costFactor]));
  const schooling = new Map(education.cities.map((city) => [city.id, city]));
  return industry.cities.map((city) => ({
    ...city,
    costFactor: costFactors.get(city.id) ?? 1,
    universities: schooling.get(city.id)?.universities ?? [],
    centers: schooling.get(city.id)?.centers ?? [],
    science: schooling.get(city.id)?.science ?? null
  }));
}

// Mjere na kojima se provjerava obećanje (REQ-SW-1527).
function measureState(cities, env) {
  const open = cities.filter((city) => !city.isOccupied);
  const sum = (read) => open.reduce((total, city) => total + read(city), 0);
  return {
    [STATE_BUDGET.INDUSTRY]: sum((city) => resolveCityIncome(city.population, city.factories).factoryIncome
      + (city.developmentCompanies ?? []).reduce((total, company) => total + resolveDevelopmentCompanyIncome(company, city.computing), 0)),
    [STATE_BUDGET.EDUCATION]: sum((city) => city.universities.reduce((total, uni) => total + resolveExpectedGraduates(uni.level), 0)),
    [STATE_BUDGET.INFRASTRUCTURE]: sum(resolveBirthWeight),
    [STATE_BUDGET.MILITARY]: env.own,
    // Poeni istraživanja po potezu, odvojeno od diplomaca.
    research: sum((city) => (city.centers ?? []).reduce((total, center) => total + (center.research ?? 0), 0))
  };
}

// Šta su vlade članica već prihvatile iz istih gradova (savezni ministar dopunjava, ne ponavlja).
async function loadMemberSpending(context, stateId) {
  const spent = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  for (const memberId of context.confederationMembers.get(stateId) ?? []) {
    const approved = (await loadLastAppliedBudgetCycle(memberId))?.decision?.approved ?? {};
    BUDGET_KEYS.forEach((key) => { spent[key] += Number(approved[key]) || 0; });
  }
  return spent;
}

// Cijena poena iz stvarnog održavanja sopstvene vojske; bez vojske procjena.
function resolvePointPrice(armyUpkeep, points) {
  return armyUpkeep > 0 && points > 0 ? Math.max(1, armyUpkeep / ARMY_UPKEEP_RATE_PER_TURN / points) : VALUE_RATES.armyPointPrice;
}

async function planMilitaryOffer({ world, env, income, cycleTurns, budget, pointPrice, keepCostPerPoint, maxStrength }) {
  const rules = await findMemberRules(world.simulationId, world.stateId);
  const bias = await loadStateGoalBias(world.simulationId, world.stateId);
  const armament = bias?.reclaimArmament ?? null;
  const holders = new Set((armament?.holderIds ?? []).map((id) => world.confederationOf.get(Number(id)) ?? Number(id)));
  const rivals = env.rivals.map((rival) => (holders.has(rival.id) ? { ...rival, rivalry: Math.max(rival.rivalry, armament.intensity) } : rival));
  const factor = (bias?.militaryDesireFactor?.() ?? 1) * (armament?.budgetFactor ?? 1);
  return planDefenseOffer({
    env: { ...env, rivals }, income, cycleTurns, budget, goalFactor: factor,
    pricePerPoint: pointPrice, keepCostPerPoint, maxStrength, allowed: rules?.armyAllowed !== false
  });
}

async function planDiplomacyOffer({ world, env, income, cycleTurns, budget }) {
  const grants = await loadMandateOptionState(world.stateId, 'foreign.grants', 'foreign');
  const exiles = await loadGoalExileNames(world.simulationId, world.stateId);
  const cost = income * cycleTurns * EXILE_SUPPORT_SHARE;
  const goals = exiles.map((name) => ({ cost: cost / exiles.length, value: cost / exiles.length, what: `podrška: ${name}` }));
  return planForeignOffer({ env, income, budget, aidAllowed: grants.enabled, goals });
}

// Vraća { offers, goal, pointPrice, kept, priorities, measures, laborTight, unemploymentPercent }.
async function loadMinisterOffers({ world, env, context, expectedIncome, cycleTurns, balances, mandatoryNext, incoming, armyUpkeep, salaries = 0 }) {
  const income = Math.max(0, expectedIncome);
  const budget = income * cycleTurns + BUDGET_KEYS.reduce((sum, key) => sum + Math.max(0, balances[key]), 0);
  const cities = await loadOfferCities(context, world.stateId);
  const labor = summarizeLaborMarket(cities);
  // U opasnosti ulaganja koja se vraćaju tek za mnogo godina vrijede manje, jer ih država možda neće dočekati.
  const { risk } = assessThreats(env.neighbors, env.own + env.allied);
  const common = { cities, discount: resolveDiscount(risk), cycleTurns, budget };
  const pointPrice = resolvePointPrice(armyUpkeep, env.own);
  // Republika koja se priprema za izlazak ulaže u vojsku, ali najviše do limita KF (REQ-SW-1807, REQ-SW-1808).
  const preparation = world.enemies.size ? null : await loadPreparationArmy(world.simulationId, world.stateId);
  const maxStrength = preparation?.limitStrength ?? null;
  const defense = await planMilitaryOffer({
    world, env, income, cycleTurns, budget, pointPrice, maxStrength,
    keepCostPerPoint: env.own > 0 ? (armyUpkeep + salaries) / env.own : 0
  });
  const laborTight = isLaborTight(labor, DEFAULT_LABOR_TIGHT_PERCENT);
  const offers = {
    [STATE_BUDGET.MILITARY]: defense.offer,
    [STATE_BUDGET.EDUCATION]: planEducationOffer({ ...common, laborTight }),
    [STATE_BUDGET.INDUSTRY]: planIndustryOffer({ ...common, laborTight }),
    [STATE_BUDGET.INFRASTRUCTURE]: planInfrastructureOffer({ ...common, worldCities: context.presentedCities }),
    [STATE_BUDGET.FOREIGN]: await planDiplomacyOffer({ world, env, income, cycleTurns, budget })
  };
  const memberSpending = await loadMemberSpending(context, world.stateId);
  const kept = {};
  const priorities = {};
  for (const [key, ministry] of Object.entries(CIVIL)) {
    const option = await loadMandateOptionState(world.stateId, findDirectiveOption(ministry).key, ministry);
    const running = Math.max(0, mandatoryNext[key]) * cycleTurns;
    if (!option.enabled) {
      offers[key] = EMPTY_OFFER;
      // Ministar bez mandata zadržava svoj priliv i stanje; tim novcem raspolaže igrač ili GM.
      kept[key] = Math.max(0, Math.max(0, incoming[key]) * cycleTurns + Math.max(0, balances[key]) - running);
    } else {
      offers[key] = skipSpent(offers[key], memberSpending[key]);
      if (ministry === 'education') {
        priorities[key] = resolveFirstUniversityPriority({ cities, directive: option.params, spare: Math.max(0, balances[key] - running) });
      }
    }
  }
  if (preparation) {
    const need = resolvePreparationArmyNeed({
      level: preparation.level, share: VALUE_RATES.firstArmyShare, incomeCycle: income * cycleTurns,
      unspent: Math.max(0, balances[STATE_BUDGET.MILITARY]) - Math.max(0, mandatoryNext[STATE_BUDGET.MILITARY]) * cycleTurns,
      room: maxStrength === null ? Infinity : Math.max(0, maxStrength - env.own) * pointPrice
    });
    if (need >= 1) priorities[STATE_BUDGET.MILITARY] = { need, label: 'priprema za nezavisnost' };
  }
  return {
    offers, goal: defense.goal, keptStrength: defense.keptStrength, pointPrice, kept, priorities, measures: measureState(cities, env), laborTight, unemploymentPercent: labor.unemploymentPercent
  };
}

export { loadMinisterOffers, loadOfferCities };
