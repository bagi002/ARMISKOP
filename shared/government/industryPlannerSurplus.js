import { FACTORY_BASE_WORKERS, resolveFactoryBuildCost } from '../economy/factoryPolicy.js';
import { DEFAULT_LABOR_TIGHT_PERCENT, describeLabor, isLaborTight } from './laborMarketPolicy.js';
import { SURPLUS_GOAL } from './ministryDirectiveCore.js';
import { MAX_STEPS, citiesByUnemployment } from './industryPlannerGrowthGoals.js';
import { runDevelopment } from './industryPlannerDevelopment.js';
import { allFactories, byPriority } from './industryPlannerLevelGoals.js';
import { investmentCost, levelUpGain, levelUpJobs, levelUpNetGain, xpToSafeLevelUp } from './industryPlannerMath.js';

// Ulaganje viska ministra industrije (REQ-SW-506, REQ-SW-1121, REQ-SW-748): posle ciljeva mandata ostatak kase
// prvo gradi prvu fabriku u gradovima bez fabrike sa visokom nezaposlenoscu, pa ide u nivoe fabrika po najboljem
// povratu (bez praga povrata), pa u nove fabrike u ostalim gradovima sa nezaposlenima.
// Dok je trziste zategnuto visak ne otvara nove fabrike, ali i dalje dize nivoe koji se isplate sa postojecim radnicima.
// Prva fabrika: grad sa bar cetvrtinom posade nove fabrike nezaposlenih (inace bi stajala poluprazna).
const FIRST_FACTORY_MIN_CREW_SHARE = 0.25;
const DEFAULT_FIRST_FACTORY_THRESHOLD = 10;
function investInFactories(plan) {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const best = allFactories(plan)
      .map(({ city, factory }) => {
        const xp = xpToSafeLevelUp(factory);
        const gain = levelUpGain(city, factory);
        return { city, factory, xp, gain, payback: gain > 0 ? investmentCost(factory, xp) / gain : Infinity };
      })
      .filter((entry) => entry.gain > 0 && plan.canInvest(entry.factory, entry.xp) && levelUpNetGain(entry.city, entry.factory) > 0)
      .sort((left, right) => byPriority(plan, left, right) || left.payback - right.payback)[0];
    if (!best) return;
    const reason = `višak kase: povraćaj oko ${Math.ceil(best.payback)} poteza (+${Math.round(best.gain)} EUR po potezu)`;
    plan.invest(best.city, best.factory, best.xp, SURPLUS_GOAL, reason, { jobs: levelUpJobs(best.factory), gain: best.gain });
  }
}

// Prag nezaposlenosti za prvu fabriku: iz cilja "Nova fabrika" (ako je ukljucen), inace 10%.
function firstFactoryThreshold(plan) {
  const goal = plan.directive.goals?.find((entry) => entry.key === 'new_factory' && entry.enabled);
  const threshold = Number(goal?.threshold);
  return Number.isFinite(threshold) && threshold > 0 ? threshold : DEFAULT_FIRST_FACTORY_THRESHOLD;
}

// Grad bez ijedne fabrike i sa visokom nezaposlenoscu dobija prvu fabriku prije nadogradnji (Issue #37):
// nova fabrika otvara posao tamo gdje ga nema, a nadogradnja samo siri vec zaposlen grad.
function buildFirstFactories(plan) {
  const minUnemployed = Math.ceil(FACTORY_BASE_WORKERS * FIRST_FACTORY_MIN_CREW_SHARE);
  citiesByUnemployment(plan, firstFactoryThreshold(plan))
    .filter(({ city, unemployed }) => city.factories.length === 0 && unemployed >= minUnemployed)
    .forEach(({ city, unemployed, percent }) => {
      const cost = resolveFactoryBuildCost(0) * (city.buildCostFactor ?? 1);
      if (cost > plan.directive.maxNewFactoryCost) return;
      const jobs = Math.min(FACTORY_BASE_WORKERS, unemployed);
      plan.build(city, cost, SURPLUS_GOAL, `${city.name}: prva fabrika iz viška kase (prednost pred nadogradnjama), `
        + `nezaposlenost ${percent.toFixed(1)}%, otvara ${jobs} mjesta`, { jobs });
    });
}

function buildNewFactories(plan) {
  citiesByUnemployment(plan, 0)
    .filter(({ city }) => !city.factories.some((factory) => factory.isNew))
    .sort((left, right) => Number(left.city.factories.length > 0) - Number(right.city.factories.length > 0))
    .forEach(({ city, unemployed, percent }) => {
      const cost = resolveFactoryBuildCost(city.factories.length) * (city.buildCostFactor ?? 1);
      if (cost > plan.directive.maxNewFactoryCost) return;
      const jobs = Math.min(FACTORY_BASE_WORKERS, unemployed);
      plan.build(city, cost, SURPLUS_GOAL, `${city.name}: višak kase, nezaposlenost ${percent.toFixed(1)}%, nova fabrika otvara ${jobs} mjesta`, { jobs });
    });
}

function runIndustrySurplus(plan) {
  runDevelopment(plan, { threshold: Infinity }, SURPLUS_GOAL);
  if (plan.labor && isLaborTight(plan.labor, DEFAULT_LABOR_TIGHT_PERCENT)) {
    investInFactories(plan);
    if (plan.remaining > 0) plan.skip(SURPLUS_GOAL, `Tržište rada zategnuto (${describeLabor(plan.labor)}): višak ne otvara nove fabrike.`);
    return;
  }
  buildFirstFactories(plan);
  if (plan.remaining > 0) investInFactories(plan);
  if (plan.remaining > 0) buildNewFactories(plan);
}

export { runIndustrySurplus };
