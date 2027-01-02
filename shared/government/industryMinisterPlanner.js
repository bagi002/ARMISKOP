import { MAX_FACTORY_XP_PER_ACTION } from '../economy/factoryPolicy.js';
import { resolveFactoryEngineerEffects } from '../education/engineerSkillPolicy.js';
import { findIndustryGoal, prioritizeIndustryGoals } from './industryDirectivePolicy.js';
import {
  DEFAULT_LABOR_TIGHT_PERCENT, describeLabor, isLaborTight, summarizeLaborMarket
} from './laborMarketPolicy.js';
import { SURPLUS_GOAL, isCityEligible, labelPlanEntries, resolveMinisterBudget, runSurplusStage } from './ministryDirectiveCore.js';
import { runEngineerFactories, runFinishLevel, runKeepLevel } from './industryPlannerLevelGoals.js';
import { runBestReturn, runNewFactory } from './industryPlannerGrowthGoals.js';
import { runDevelopment } from './industryPlannerDevelopment.js';
import { runEmployment } from './industryPlannerEmployment.js';
import { runIndustrySurplus } from './industryPlannerSurplus.js';
import { applyXp, investmentCost } from './industryPlannerMath.js';

// Planer ministra industrije (REQ-SW-312, REQ-SW-1121): od gradova drzave, kase Industrija i mandata pravi listu ulaganja.
// cities: [{ id, name, population, isOccupied, ownSharePercent, factories: [{ id, name, xp, level, engineerEffects,
// xpPointCost, decayReduction }] }]. Isti planer koriste potez (izvrsenje) i pregled u UI-u.
const GOAL_RUNNERS = Object.freeze({
  keep_level: runKeepLevel,
  development: runDevelopment,
  employment: runEmployment,
  best_return: runBestReturn,
  finish_level: runFinishLevel,
  engineer_factories: runEngineerFactories,
  new_factory: runNewFactory
});

// Ciljevi koji sire kapacitet / traznju za radnicima — dok je trziste zategnuto ostaju iskljuceni
// (ukljucujuci employment: model fabrika moze jos vidjeti "nezaposlene" dok je realno trziste zategnuto).
// Nivo koji se isplati sa postojecim radnicima (best_return) dize se i tada (REQ-SW-1523).
const CAPACITY_GOALS = Object.freeze(new Set([
  'employment', 'finish_level', 'new_factory', 'engineer_factories'
]));

function resolveTightThreshold(directive) {
  const employment = (directive.goals ?? []).find((goal) => goal.key === 'employment' && goal.enabled);
  const threshold = Number(employment?.threshold);
  return Number.isFinite(threshold) ? threshold : DEFAULT_LABOR_TIGHT_PERCENT;
}

function cloneCity(city) {
  return {
    ...city,
    factories: city.factories.map((factory) => ({ ...factory, spent: 0 })),
    developmentCompanies: (city.developmentCompanies ?? []).map((company) => ({ ...company })),
    spareEngineers: [...(city.waitingEngineers ?? [])].sort((left, right) => right.level - left.level)
  };
}

function createPlan(cities, directive, available) {
  const plan = {
    directive,
    remaining: available,
    cities: cities.filter((city) => isCityEligible(city, directive)).map(cloneCity),
    actions: [],
    skipped: [],
    isPriority: (cityId) => directive.priorityCityIds.includes(cityId),
    canInvest(factory, xp) {
      const cost = investmentCost(factory, xp);
      if (xp <= 0 || xp > MAX_FACTORY_XP_PER_ACTION || cost > plan.remaining + 1e-6) return false;
      // Jedan pun nivo u potezu prolazi i kada je skuplji od ogranicenja (REQ-SW-506), da kasa ne ostane zarobljena.
      return directive.maxPerFactory <= 0 || !factory.raised || factory.spent + cost <= directive.maxPerFactory + 1e-6;
    },
    invest(city, factory, xp, goal, reason, extra = {}) {
      if (!plan.canInvest(factory, xp)) return false;
      const cost = investmentCost(factory, xp);
      const levelBefore = factory.level;
      applyXp(factory, xp);
      // Inženjer koji čeka zauzima jedno novo mjesto; ne računa se ponovo pri sljedećem nivou.
      if (factory.level > levelBefore && city.spareEngineers?.length) {
        const engineer = city.spareEngineers.shift();
        factory.engineers = [...(factory.engineers ?? []), engineer];
        factory.engineerEffects = resolveFactoryEngineerEffects(factory.engineers);
      }
      factory.raised = factory.raised || factory.level > levelBefore;
      factory.spent += cost;
      plan.remaining -= cost;
      plan.actions.push({
        type: 'invest', goal, reason, cityId: city.id, cityName: city.name, factoryId: factory.id,
        factoryName: factory.name, xp, cost, levelBefore, levelAfter: factory.level, jobs: 0, gain: 0, ...extra
      });
      return true;
    },
    build(city, cost, goal, reason, extra = {}) {
      if (cost > plan.remaining + 1e-6) return false;
      plan.remaining -= cost;
      city.factories.push({ id: null, isNew: true, name: 'Nova fabrika', xp: 0, level: 1, engineerEffects: {}, spent: 0 });
      plan.actions.push({ type: 'build', goal, reason, cityId: city.id, cityName: city.name, cost, xp: 0, jobs: 0, gain: 0, ...extra });
      return true;
    },
    skip(goal, text) {
      plan.skipped.push({ goal, text });
    }
  };
  return plan;
}

function planIndustryMinister({ cities = [], pot = 0, directive }) {
  const available = resolveMinisterBudget(directive, pot);
  const plan = createPlan(cities, directive, available);
  plan.labor = summarizeLaborMarket(plan.cities);
  const tightThreshold = resolveTightThreshold(directive);
  const tight = isLaborTight(plan.labor, tightThreshold);
  if (tight) {
    plan.skip(SURPLUS_GOAL, `Tržište rada zategnuto (${describeLabor(plan.labor)} <= ${tightThreshold}%): nove fabrike čekaju, dižu se samo nivoi koji se isplate sa postojećim radnicima.`);
  }
  const goals = prioritizeIndustryGoals(directive.goals.filter((goal) => goal.enabled && GOAL_RUNNERS[goal.key]));
  goals.forEach((goal) => {
    if (plan.remaining <= 0 && goal.key !== 'keep_level') return;
    if (tight && CAPACITY_GOALS.has(goal.key)) {
      plan.skip(goal.key, `Tržište rada zategnuto (${describeLabor(plan.labor)}): ${findIndustryGoal(goal.key)?.label ?? goal.key} odložen.`);
      return;
    }
    GOAL_RUNNERS[goal.key](plan, goal);
  });
  runSurplusStage(plan, pot, directive, runIndustrySurplus);
  const spent = available - plan.remaining;
  return {
    pot,
    available,
    spent,
    remaining: plan.remaining,
    // Signal za premjestaj kase: ostatak koji industrija ne moze korisno potrositi.
    idleCash: tight && plan.remaining > 0,
    laborTight: tight,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    actions: labelPlanEntries(plan.actions, findIndustryGoal),
    skipped: labelPlanEntries(plan.skipped, findIndustryGoal)
  };
}

export { planIndustryMinister };
