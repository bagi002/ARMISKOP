import { resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import { dropsThisTurn, investmentCost, jobsLostOnDrop, levelUpJobs, xpToKeepLevel, xpToSafeLevelUp } from './industryPlannerMath.js';

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Ciljevi planera vezani za nivo fabrike (REQ-SW-312): cuvanje, zavrsavanje i fabrike sa inzenjerima.
function allFactories(plan) {
  return plan.cities.flatMap((city) => city.factories.filter((factory) => !factory.isNew).map((factory) => ({ city, factory })));
}

function byPriority(plan, left, right) {
  return Number(plan.isPriority(right.city.id)) - Number(plan.isPriority(left.city.id));
}

function runKeepLevel(plan) {
  const candidates = allFactories(plan)
    .map((entry) => ({ ...entry, xp: xpToKeepLevel(entry.factory), jobs: jobsLostOnDrop(entry.factory) }))
    .filter((entry) => entry.xp > 0)
    .sort((left, right) => byPriority(plan, left, right) || right.jobs - left.jobs
      || investmentCost(left.factory, left.xp) - investmentCost(right.factory, right.xp));
  if (candidates.length === 0) {
    plan.skip('keep_level', 'Nijedna fabrika ne ulazi u pad nivoa ovog poteza, pa čuvanje nije trebalo.');
    return;
  }
  candidates.forEach(({ city, factory, xp, jobs }) => {
    const dropping = dropsThisTurn(factory);
    const reason = dropping
      ? `spriječen pad na nivo ${factory.level - 1} (čuva ${jobs} radnih mjesta)`
      : `nivo ${factory.level} ostaje van pada nivoa (čuva ${jobs} radnih mjesta)`;
    if (plan.invest(city, factory, xp, 'keep_level', reason, { jobs })) return;
    const cost = investmentCost(factory, xp);
    const limit = plan.directive.maxPerFactory;
    const cause = limit > 0 && factory.spent + cost > limit
      ? `više od ograničenja po fabrici (${eur(limit)})`
      : `ostalo je samo ${eur(plan.remaining)}`;
    const outcome = dropping ? `pada na nivo ${factory.level - 1}` : 'ulazi u pad nivoa';
    plan.skip('keep_level', `${factory.name} (${city.name}) ${outcome}: čuvanje košta ${eur(cost)}, ${cause}.`);
  });
}

function runFinishLevel(plan, goal) {
  const limitShare = goal.threshold / 100;
  const candidates = allFactories(plan)
    .map((entry) => {
      const step = resolveFactoryLevelThreshold(entry.factory.level + 1) - resolveFactoryLevelThreshold(entry.factory.level);
      const missing = resolveFactoryLevelThreshold(entry.factory.level + 1) - entry.factory.xp;
      return { ...entry, step, missing };
    })
    .filter((entry) => entry.missing > 0 && entry.missing <= entry.step * limitShare)
    .sort((left, right) => byPriority(plan, left, right) || left.missing - right.missing);
  let missed = 0;
  candidates.forEach(({ city, factory, missing }) => {
    const reason = `završen nivo ${factory.level + 1} (falilo ${Math.ceil(missing)} XP)`;
    const extra = { jobs: levelUpJobs(factory) };
    if (!plan.invest(city, factory, xpToSafeLevelUp(factory), 'finish_level', reason, extra)) missed += 1;
  });
  if (missed > 0) plan.skip('finish_level', `${missed} fabrika blizu sljedećeg nivoa ostaje nedovršeno.`);
}

function engineerScore(factory) {
  const effects = factory.engineerEffects ?? {};
  return (Number(effects.development) || 0) + (Number(effects.productivity) || 0);
}

function runEngineerFactories(plan) {
  const candidates = allFactories(plan)
    .filter((entry) => engineerScore(entry.factory) > 0)
    .sort((left, right) => byPriority(plan, left, right) || engineerScore(right.factory) - engineerScore(left.factory));
  let missed = 0;
  candidates.forEach(({ city, factory }) => {
    const effects = factory.engineerEffects ?? {};
    const parts = [];
    if (effects.development) parts.push(`XP jeftiniji ${Math.round(effects.development * 100)}%`);
    if (effects.productivity) parts.push(`profit +${Math.round(effects.productivity * 100)}%`);
    const reason = `nivo ${factory.level + 1}; inženjeri: ${parts.join(', ')}`;
    const extra = { jobs: levelUpJobs(factory) };
    if (!plan.invest(city, factory, xpToSafeLevelUp(factory), 'engineer_factories', reason, extra)) missed += 1;
  });
  if (missed > 0) plan.skip('engineer_factories', `${missed} fabrika sa inženjerima ostaje bez ulaganja.`);
}

export { allFactories, byPriority, runEngineerFactories, runFinishLevel, runKeepLevel };
