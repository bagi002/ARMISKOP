import { FACTORY_BASE_WORKERS, resolveFactoryBuildCost } from '../economy/factoryPolicy.js';
import { allFactories, byPriority } from './industryPlannerLevelGoals.js';
import { cityUnemployment, investmentCost, levelUpGain, levelUpJobs, xpToSafeLevelUp } from './industryPlannerMath.js';

// Ciljevi rasta (REQ-SW-312): zaposljavanje, najbolji povrat i nova fabrika.
const MAX_STEPS = 60;

function citiesByUnemployment(plan, thresholdPercent) {
  return plan.cities
    .map((city) => ({ city, ...cityUnemployment(city) }))
    .filter((entry) => entry.percent >= thresholdPercent && entry.unemployed > 0)
    .sort((left, right) => byPriority(plan, left, right) || right.unemployed - left.unemployed);
}

// Najjeftinije novo radno mesto u gradu (puni nivo koji ne pada u istom potezu).
function cheapestJobOption(city, unemployed) {
  return city.factories
    .filter((factory) => !factory.isNew)
    .map((factory) => {
      const xp = xpToSafeLevelUp(factory);
      const jobs = Math.min(levelUpJobs(factory), unemployed);
      return { factory, xp, jobs, perJob: jobs > 0 ? investmentCost(factory, xp) / jobs : Infinity };
    })
    .filter((option) => option.jobs > 0)
    .sort((left, right) => left.perJob - right.perJob);
}

function runEmployment(plan, goal) {
  let blocked = 0;
  let withoutFactory = 0;
  citiesByUnemployment(plan, goal.threshold).forEach(({ city }) => {
    for (let step = 0; step < MAX_STEPS; step += 1) {
      const { unemployed, percent } = cityUnemployment(city);
      if (percent < goal.threshold || unemployed <= 0) return;
      const options = cheapestJobOption(city, unemployed);
      if (options.length === 0) {
        withoutFactory += 1;
        return;
      }
      const option = options.find((entry) => plan.canInvest(entry.factory, entry.xp));
      if (!option) {
        blocked += 1;
        return;
      }
      const reason = `${city.name}: nezaposlenost ${percent.toFixed(1)}%, nivo ${option.factory.level + 1} otvara ${option.jobs} mesta`;
      plan.invest(city, option.factory, option.xp, 'employment', reason, { jobs: option.jobs });
    }
  });
  if (blocked > 0) plan.skip('employment', `${blocked} gradova ostaje iznad praga nezaposlenosti: nema dovoljno novca.`);
  if (withoutFactory > 0) plan.skip('employment', `${withoutFactory} gradova iznad praga nema fabriku; zaposljava ih cilj "Nova fabrika".`);
}

function runBestReturn(plan, goal) {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const best = allFactories(plan)
      .map(({ city, factory }) => {
        const xp = xpToSafeLevelUp(factory);
        const gain = levelUpGain(city, factory);
        return { city, factory, xp, gain, payback: gain > 0 ? investmentCost(factory, xp) / gain : Infinity };
      })
      .filter((entry) => entry.payback <= goal.threshold && plan.canInvest(entry.factory, entry.xp))
      .sort((left, right) => byPriority(plan, left, right) || left.payback - right.payback)[0];
    if (!best) return;
    const reason = `povracaj oko ${Math.ceil(best.payback)} poteza (+${Math.round(best.gain)} EUR po potezu)`;
    plan.invest(best.city, best.factory, best.xp, 'best_return', reason, { jobs: levelUpJobs(best.factory), gain: best.gain });
  }
}

function isWorthBuilding(plan, city, unemployed) {
  const cost = resolveFactoryBuildCost(city.factories.length);
  if (cost > plan.directive.maxNewFactoryCost) return false;
  // Poredi se samo sa dizanjem nivoa koje je u ovom potezu izvodljivo (novac i ogranicenje po fabrici).
  const existing = cheapestJobOption(city, unemployed).find((option) => plan.canInvest(option.factory, option.xp));
  return !existing || cost / Math.min(FACTORY_BASE_WORKERS, unemployed) < existing.perJob;
}

// Najvise jedna nova fabrika po gradu u potezu; gradovi bez fabrike imaju prednost.
function runNewFactory(plan, goal) {
  const candidates = citiesByUnemployment(plan, goal.threshold)
    .filter(({ city, unemployed }) => isWorthBuilding(plan, city, unemployed))
    .sort((left, right) => Number(left.city.factories.length > 0) - Number(right.city.factories.length > 0));
  let unaffordable = 0;
  candidates.forEach(({ city, unemployed, percent }) => {
    const cost = resolveFactoryBuildCost(city.factories.length);
    const jobs = Math.min(FACTORY_BASE_WORKERS, unemployed);
    if (!plan.build(city, cost, 'new_factory', `${city.name}: nezaposlenost ${percent.toFixed(1)}%, nova fabrika otvara ${jobs} mesta`, { jobs })) {
      unaffordable += 1;
    }
  });
  if (unaffordable > 0) plan.skip('new_factory', `${unaffordable} gradova ceka novu fabriku: nema dovoljno novca u ovom potezu.`);
}

export { MAX_STEPS, citiesByUnemployment, runBestReturn, runEmployment, runNewFactory };
