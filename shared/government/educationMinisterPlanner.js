import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import {
  MAX_UNIVERSITY_XP_PER_ACTION,
  UNIVERSITY_XP_DECAY_RATE,
  UNIVERSITY_XP_POINT_COST,
  resolveExpectedGraduates,
  resolveUniversityBuildCost
} from '../education/universityPolicy.js';
import { EDUCATION_DIRECTIVE_POLICY } from './educationDirectivePolicy.js';
import { describeLabor, summarizeLaborMarket } from './laborMarketPolicy.js';
import {
  SURPLUS_GOAL, isCityEligible, labelPlanEntries, priorityFirst, resolveMinisterBudget, runSurplusStage
} from './ministryDirectiveCore.js';

// Planer ministra obrazovanja (REQ-SW-314). cities: [{ id, name, population, isOccupied, ownSharePercent,
// universities: [{ id, name, xp, level }] }]; upkeep: odrzavanje univerziteta u ovom potezu (ministar ga ne dira).
const KEEP = 1 - UNIVERSITY_XP_DECAY_RATE;
const MAX_GRADUATE_STEPS = 60;

const xpToKeep = (uni) => (uni.level > 1 ? Math.max(0, Math.ceil(resolveFactoryLevelThreshold(uni.level) / KEEP - uni.xp)) : 0);
const xpToLevelUp = (uni) => Math.max(1, Math.ceil(resolveFactoryLevelThreshold(uni.level + 1) / KEEP - uni.xp));

function createPlan(cities, directive, available) {
  const eligible = cities.filter((city) => isCityEligible(city, directive));
  const plan = {
    remaining: available,
    labor: summarizeLaborMarket(cities),
    cities: eligible,
    universities: eligible.flatMap((city) => city.universities
      .filter(() => !city.isOccupied)
      .map((uni) => ({ ...uni, cityId: city.id, cityName: city.name, spent: 0 }))),
    actions: [],
    skipped: [],
    invest(uni, xp, goal, reason, extra = {}) {
      const cost = xp * UNIVERSITY_XP_POINT_COST;
      if (xp <= 0 || xp > MAX_UNIVERSITY_XP_PER_ACTION || cost > plan.remaining + 1e-6) return false;
      // Jedan pun nivo u potezu prolazi i preko ogranicenja (REQ-SW-506), da kasa ne ostane zarobljena.
      if (directive.maxPerUniversity > 0 && uni.raised && uni.spent + cost > directive.maxPerUniversity + 1e-6) return false;
      const levelBefore = uni.level;
      uni.xp += xp;
      uni.level = resolveFactoryLevel(uni.xp);
      uni.raised = uni.raised || uni.level > levelBefore;
      uni.spent += cost;
      plan.remaining -= cost;
      plan.actions.push({
        type: 'invest', goal, reason, cityId: uni.cityId, cityName: uni.cityName, universityId: uni.id,
        universityName: uni.name, xp, cost, levelBefore, levelAfter: uni.level, graduates: 0, ...extra
      });
      return true;
    },
    build(city, cost, goal, reason) {
      if (cost > plan.remaining + 1e-6) return false;
      plan.remaining -= cost;
      plan.actions.push({ type: 'build', goal, reason, cityId: city.id, cityName: city.name, xp: 0, cost, graduates: resolveExpectedGraduates(1) });
      return true;
    },
    skip(goal, text) {
      plan.skipped.push({ goal, text });
    }
  };
  return plan;
}

function runKeepLevel(plan, goal, directive) {
  [...plan.universities].sort(priorityFirst(directive, (l, r) => r.level - l.level)).forEach((uni) => {
    const xp = xpToKeep(uni);
    if (xp > 0) plan.invest(uni, xp, goal.key, `Ne pada sa nivoa ${uni.level}`);
  });
}

const NO_UNIVERSITY = 'Drzava jos nema univerzitet; gradi ga cilj "Novi univerzitet".';

function runFinishLevel(plan, goal, directive) {
  if (plan.universities.length === 0) {
    plan.skip(goal.key, NO_UNIVERSITY);
    return;
  }
  const near = plan.universities.filter((uni) => xpToLevelUp(uni) <= (uni.level * 100 * goal.threshold) / 100);
  if (near.length === 0) plan.skip(goal.key, `Nijednom univerzitetu ne fali manje od ${goal.threshold}% nivoa.`);
  [...near].sort(priorityFirst(directive, (l, r) => xpToLevelUp(l) - xpToLevelUp(r))).forEach((uni) => {
    plan.invest(uni, xpToLevelUp(uni), goal.key, `Dovrsava nivo ${uni.level + 1}`);
  });
}

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Ulaze se samo u ceo sledeci nivo; neutrosen novac ostaje u kasi za sledece poteze.
function explainNoGraduates(plan, goal, directive) {
  if (plan.universities.length === 0) {
    plan.skip(goal.key, NO_UNIVERSITY);
    return;
  }
  const below = plan.universities.filter((uni) => uni.level < goal.threshold);
  if (below.length === 0) {
    plan.skip(goal.key, `Svi univerziteti su vec na nivou ${goal.threshold} ili vise.`);
    return;
  }
  const cheapest = below.map((uni) => ({ uni, cost: xpToLevelUp(uni) * UNIVERSITY_XP_POINT_COST })).sort((l, r) => l.cost - r.cost)[0];
  const step = `Sledeci nivo univerziteta ${cheapest.uni.name} (${cheapest.uni.level} -> ${cheapest.uni.level + 1}) kosta oko ${eur(cheapest.cost)}`;
  if (directive.maxPerUniversity > 0 && cheapest.uni.raised && cheapest.uni.spent + cheapest.cost > directive.maxPerUniversity) {
    plan.skip(goal.key, `${step}, vise od ogranicenja po univerzitetu (${eur(directive.maxPerUniversity)}).`);
    return;
  }
  plan.skip(goal.key, `${step}, a ostalo je ${eur(plan.remaining)}; novac ostaje u kasi i skuplja se za sledece poteze.`);
}

// Diplomci rastu sa 0.2 * L^0.8: bira nivo sa najvise novih diplomaca po evru.
function runMoreGraduates(plan, goal, directive) {
  const blocked = new Set();
  const before = plan.actions.length;
  const gain = (uni) => resolveExpectedGraduates(uni.level + 1) - resolveExpectedGraduates(uni.level);
  for (let step = 0; step < MAX_GRADUATE_STEPS && plan.remaining > 0; step += 1) {
    const best = plan.universities
      .filter((uni) => !blocked.has(uni.id) && uni.level < goal.threshold)
      .sort((left, right) => gain(right) / xpToLevelUp(right) - gain(left) / xpToLevelUp(left))[0];
    if (!best) break;
    const extra = { graduates: gain(best) };
    if (!plan.invest(best, xpToLevelUp(best), goal.key, `Nivo ${best.level + 1}: vise diplomaca`, extra)) blocked.add(best.id);
  }
  if (plan.actions.length === before) explainNoGraduates(plan, goal, directive);
}

// Univerzitet u svakom dovoljno velikom gradu bez univerziteta, od najveceg, dok ima novca.
function runNewUniversity(plan, goal) {
  const cities = plan.cities
    .filter((entry) => !entry.isOccupied && entry.universities.length === 0 && entry.population >= goal.threshold)
    .sort((left, right) => right.population - left.population);
  if (cities.length === 0) {
    plan.skip(goal.key, `Nema neokupiranog grada od ${goal.threshold} stanovnika bez univerziteta.`);
    return;
  }
  const waiting = cities.filter((city) => (
    !plan.build(city, resolveUniversityBuildCost(0), goal.key, `Grad bez univerziteta (${city.population} stanovnika)`)
  ));
  if (waiting.length > 0) plan.skip(goal.key, `Nema dovoljno novca za univerzitet u gradu ${waiting.map((city) => city.name).join(', ')}.`);
}

// Ulaganje viska (REQ-SW-506): nivoi univerziteta preko praga cilja, pa univerziteti i u manjim gradovima.
const SURPLUS_UNIVERSITY_LEVEL = 30;
const SURPLUS_UNIVERSITY_POPULATION = 10000;

function runWiderGrowth(plan, directive, goalKey, label) {
  runMoreGraduates(plan, { key: goalKey, threshold: SURPLUS_UNIVERSITY_LEVEL }, directive);
  if (plan.remaining <= 0) return;
  const building = new Set(plan.actions.filter((action) => action.type === 'build').map((action) => action.cityId));
  plan.cities
    .filter((city) => !city.isOccupied && city.universities.length === 0 && !building.has(city.id)
      && city.population >= SURPLUS_UNIVERSITY_POPULATION)
    .sort((left, right) => right.population - left.population)
    .forEach((city) => plan.build(city, resolveUniversityBuildCost(0), goalKey, `${label}: grad bez univerziteta (${city.population} stanovnika)`));
}

// Djelimicni XP ka sledecem nivou: pun nivo cesto ne stane u ostatak 25% kase (REQ-SW-549).
function runPartialSurplusXp(plan) {
  for (let step = 0; step < MAX_GRADUATE_STEPS && plan.remaining >= UNIVERSITY_XP_POINT_COST; step += 1) {
    const best = plan.universities
      .filter((uni) => uni.level < SURPLUS_UNIVERSITY_LEVEL)
      .map((uni) => {
        const need = xpToLevelUp(uni);
        const xp = Math.min(need, Math.floor(plan.remaining / UNIVERSITY_XP_POINT_COST), MAX_UNIVERSITY_XP_PER_ACTION);
        return { uni, xp };
      })
      .filter((entry) => entry.xp > 0)
      .sort((left, right) => left.uni.level - right.uni.level
        || left.uni.id - right.uni.id)[0];
    if (!best) break;
    if (!plan.invest(best.uni, best.xp, SURPLUS_GOAL, `Visak kase: djelimicni XP ka nivou ${best.uni.level + 1}`)) break;
  }
}

function runSurplus(plan, directive) {
  runWiderGrowth(plan, directive, SURPLUS_GOAL, 'Visak kase');
  if (plan.remaining >= UNIVERSITY_XP_POINT_COST) runPartialSurplusXp(plan);
}

// Manjak radnika (REQ-SW-522): bez nezaposlenih rast trazi inzenjere (racionalizacija, produktivnost), ne nove fabrike.
function runLaborShortage(plan, goal, directive) {
  if (plan.labor.residents <= 0 || plan.labor.unemploymentPercent > goal.threshold) {
    plan.skip(goal.key, `Trziste rada: ${describeLabor(plan.labor)}, iznad praga ${goal.threshold}%.`);
    return;
  }
  runWiderGrowth(plan, directive, goal.key, `Manjak radnika (${describeLabor(plan.labor)})`);
}

const GOAL_RUNNERS = Object.freeze({
  keep_level: runKeepLevel,
  finish_level: runFinishLevel,
  more_graduates: runMoreGraduates,
  new_university: runNewUniversity,
  labor_shortage: runLaborShortage
});

function planEducationMinister({ cities = [], pot = 0, upkeep = 0, directive }) {
  const available = Math.max(0, Math.min(resolveMinisterBudget(directive, pot), pot - directive.reserve - upkeep));
  const plan = createPlan(cities, directive, available);
  directive.goals.filter((goal) => goal.enabled && GOAL_RUNNERS[goal.key]).forEach((goal) => {
    if (plan.remaining > 0) GOAL_RUNNERS[goal.key](plan, goal, directive);
  });
  runSurplusStage(plan, pot - upkeep, directive, (stage) => runSurplus(stage, directive));
  return {
    pot,
    upkeep,
    available,
    spent: available - plan.remaining,
    remaining: plan.remaining,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    actions: labelPlanEntries(plan.actions, EDUCATION_DIRECTIVE_POLICY.findGoal),
    skipped: labelPlanEntries(plan.skipped, EDUCATION_DIRECTIVE_POLICY.findGoal)
  };
}

export { planEducationMinister };
