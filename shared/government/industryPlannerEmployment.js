import { FACTORY_BASE_WORKERS, resolveFactoryBuildCost } from '../economy/factoryPolicy.js';
import { cityUnemployment, investmentCost, levelUpJobs, xpToSafeLevelUp } from './industryPlannerMath.js';

// Zaposljavanje (REQ-SW-312, REQ-SW-718): globalno pohlepno - svaki korak bira najjeftinije radno mjesto u cijeloj
// drzavi, tezinski prema stopi nezaposlenosti grada (grad sa 100% nezaposlenih ima prednost pred prijestonicom sa 20%).
// Opcije su dizanje nivoa postojece fabrike i, kada je ukljucen cilj "Nova fabrika", gradnja fabrike (najvise
// jedna nova po gradu u potezu). Ranije je novac isao grad po grad od najveceg broja nezaposlenih, pa su veliki
// gradovi trosili kasu na nivoe, a gradovi bez fabrike nikad nisu dosli na red.
const MAX_EMPLOYMENT_STEPS = 400;
const MIN_RATE = 0.05;

function upgradeOptions(plan, city, unemployed) {
  return city.factories.filter((factory) => !factory.isNew).map((factory) => {
    const xp = xpToSafeLevelUp(factory);
    const jobs = Math.min(levelUpJobs(factory), unemployed);
    return { kind: 'invest', factory, xp, jobs, cost: investmentCost(factory, xp) };
  }).filter((option) => option.jobs > 0 && plan.canInvest(option.factory, option.xp));
}

function buildOption(plan, city, unemployed, percent, buildGoal) {
  if (!buildGoal || percent < buildGoal.threshold) return null;
  if (city.factories.some((factory) => factory.isNew)) return null;
  const cost = resolveFactoryBuildCost(city.factories.length) * (city.buildCostFactor ?? 1);
  if (cost > plan.directive.maxNewFactoryCost || cost > plan.remaining + 1e-6) return null;
  return { kind: 'build', cost, jobs: Math.min(FACTORY_BASE_WORKERS, unemployed) };
}

function bestStep(plan, goal, buildGoal) {
  let best = null;
  plan.cities.forEach((city) => {
    const { unemployed, percent } = cityUnemployment(city);
    if (percent < goal.threshold || unemployed <= 0) return;
    const rate = Math.max(MIN_RATE, percent / 100);
    const priority = plan.isPriority(city.id) ? 0.5 : 1;
    const options = upgradeOptions(plan, city, unemployed);
    const build = buildOption(plan, city, unemployed, percent, buildGoal);
    if (build) options.push(build);
    options.forEach((option) => {
      const score = (option.cost / option.jobs) / rate * priority;
      if (!best || score < best.score) best = { ...option, city, percent, score };
    });
  });
  return best;
}

function countWaiting(plan, goal) {
  let waiting = 0;
  let withoutFactory = 0;
  plan.cities.forEach((city) => {
    const { unemployed, percent } = cityUnemployment(city);
    if (percent < goal.threshold || unemployed <= 0) return;
    waiting += 1;
    if (!city.factories.length) withoutFactory += 1;
  });
  return { waiting, withoutFactory };
}

function runEmployment(plan, goal) {
  const buildGoal = (plan.directive.goals ?? []).find((entry) => entry.key === 'new_factory' && entry.enabled) ?? null;
  for (let step = 0; step < MAX_EMPLOYMENT_STEPS; step += 1) {
    const best = bestStep(plan, goal, buildGoal);
    if (!best) break;
    const { city, percent } = best;
    if (best.kind === 'build') {
      plan.build(city, best.cost, 'new_factory', `${city.name}: nezaposlenost ${percent.toFixed(1)}%, nova fabrika otvara ${best.jobs} mjesta (${Math.round(best.cost / best.jobs)} EUR/mjesto)`, { jobs: best.jobs });
    } else {
      plan.invest(city, best.factory, best.xp, 'employment', `${city.name}: nezaposlenost ${percent.toFixed(1)}%, nivo ${best.factory.level + 1} otvara ${best.jobs} mjesta (${Math.round(best.cost / best.jobs)} EUR/mjesto)`, { jobs: best.jobs });
    }
  }
  const { waiting, withoutFactory } = countWaiting(plan, goal);
  if (waiting > 0) plan.skip('employment', `${waiting} gradova ostaje iznad praga nezaposlenosti: nema dovoljno novca.`);
  if (withoutFactory > 0 && !buildGoal) plan.skip('employment', `${withoutFactory} gradova iznad praga nema fabriku; uključi cilj "Nova fabrika".`);
}

export { runEmployment };
