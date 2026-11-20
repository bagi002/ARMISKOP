import { FACTORY_BASE_WORKERS, resolveFactoryBuildCost } from '../economy/factoryPolicy.js';
import { DEFAULT_LABOR_TIGHT_PERCENT, describeLabor, isLaborTight } from './laborMarketPolicy.js';
import { SURPLUS_GOAL } from './ministryDirectiveCore.js';
import { MAX_STEPS, citiesByUnemployment } from './industryPlannerGrowthGoals.js';
import { allFactories, byPriority } from './industryPlannerLevelGoals.js';
import { investmentCost, levelUpGain, levelUpJobs, xpToSafeLevelUp } from './industryPlannerMath.js';

// Ulaganje viska ministra industrije (REQ-SW-506, REQ-SW-532): posle ciljeva mandata ostatak kase ide u nivoe
// fabrika po najboljem povratu (bez praga povrata), pa u nove fabrike u gradovima sa nezaposlenima.
// Dok je trziste zategnuto visak se ne trosi na sirenje kapaciteta.
function investInFactories(plan) {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const best = allFactories(plan)
      .map(({ city, factory }) => {
        const xp = xpToSafeLevelUp(factory);
        const gain = levelUpGain(city, factory);
        return { city, factory, xp, gain, payback: gain > 0 ? investmentCost(factory, xp) / gain : Infinity };
      })
      .filter((entry) => entry.gain > 0 && plan.canInvest(entry.factory, entry.xp))
      .sort((left, right) => byPriority(plan, left, right) || left.payback - right.payback)[0];
    if (!best) return;
    const reason = `visak kase: povracaj oko ${Math.ceil(best.payback)} poteza (+${Math.round(best.gain)} EUR po potezu)`;
    plan.invest(best.city, best.factory, best.xp, SURPLUS_GOAL, reason, { jobs: levelUpJobs(best.factory), gain: best.gain });
  }
}

function buildNewFactories(plan) {
  citiesByUnemployment(plan, 0)
    .filter(({ city }) => !city.factories.some((factory) => factory.isNew))
    .sort((left, right) => Number(left.city.factories.length > 0) - Number(right.city.factories.length > 0))
    .forEach(({ city, unemployed, percent }) => {
      const cost = resolveFactoryBuildCost(city.factories.length);
      if (cost > plan.directive.maxNewFactoryCost) return;
      const jobs = Math.min(FACTORY_BASE_WORKERS, unemployed);
      plan.build(city, cost, SURPLUS_GOAL, `${city.name}: visak kase, nezaposlenost ${percent.toFixed(1)}%, nova fabrika otvara ${jobs} mesta`, { jobs });
    });
}

function runIndustrySurplus(plan) {
  if (plan.labor && isLaborTight(plan.labor, DEFAULT_LABOR_TIGHT_PERCENT)) {
    plan.skip(SURPLUS_GOAL, `Trziste rada zategnuto (${describeLabor(plan.labor)}): visak ne siri fabrike.`);
    return;
  }
  investInFactories(plan);
  if (plan.remaining > 0) buildNewFactories(plan);
}

export { runIndustrySurplus };
