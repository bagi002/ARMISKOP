import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import {
  MAX_UNIVERSITY_XP_PER_ACTION,
  UNIVERSITY_XP_DECAY_RATE,
  UNIVERSITY_XP_POINT_COST,
  resolveExpectedGraduates
} from '../education/universityPolicy.js';
import { runKeepCenters, runScienceCenters } from './educationMinisterScience.js';
import { exceedsUniversityCap, resolveUniversityCap } from './educationUniversityCap.js';
import { summarizeLaborMarket } from './laborMarketPolicy.js';
import { isCityEligible, priorityFirst } from './ministryDirectiveCore.js';
import {
  SURPLUS_UNIVERSITY_LEVEL,
  SURPLUS_UNIVERSITY_POPULATION,
  runLaborShortage as runLaborShortageImpl,
  runPartialSurplusXp as runPartialSurplusXpImpl,
  runSurplus as runSurplusImpl,
  runWiderGrowth as runWiderGrowthImpl
} from './educationMinisterSurplus.js';
import {
  markUniversitySave,
  pickNewUniversityCities,
  resolveUniversityBuildCost as resolveBuildCost
} from './educationMinisterSave.js';

// Planer ministra obrazovanja (REQ-SW-314) — ciljevi i helperi.
const KEEP = 1 - UNIVERSITY_XP_DECAY_RATE;
const MAX_GRADUATE_STEPS = 60;

const xpToKeep = (uni) => (uni.level > 1 ? Math.max(0, Math.ceil(resolveFactoryLevelThreshold(uni.level) / KEEP - uni.xp)) : 0);
const xpToLevelUp = (uni) => Math.max(1, Math.ceil(resolveFactoryLevelThreshold(uni.level + 1) / KEEP - uni.xp));

function createPlan(cities, directive, available) {
  const eligible = cities.filter((city) => isCityEligible(city, directive));
  const labor = summarizeLaborMarket(cities);
  const plan = {
    remaining: available,
    labor,
    isPriority: (cityId) => Boolean(directive.priorityCityIds?.includes(cityId)),
    // Ogranicenje po univerzitetu raste pri manjku radnika; faza viska ga skida (maxPerUniversity = 0).
    universityCap: () => resolveUniversityCap(directive, labor),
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
      if (exceedsUniversityCap(uni, cost, plan.universityCap())) return false;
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
  runKeepCenters(plan, goal);
}

const NO_UNIVERSITY = 'Država još nema univerzitet; gradi ga cilj "Novi univerzitet".';

function runFinishLevel(plan, goal, directive) {
  if (plan.universities.length === 0) {
    plan.skip(goal.key, NO_UNIVERSITY);
    return;
  }
  const near = plan.universities.filter((uni) => xpToLevelUp(uni) <= (uni.level * 100 * goal.threshold) / 100);
  if (near.length === 0) plan.skip(goal.key, `Nijednom univerzitetu ne fali manje od ${goal.threshold}% nivoa.`);
  [...near].sort(priorityFirst(directive, (l, r) => xpToLevelUp(l) - xpToLevelUp(r))).forEach((uni) => {
    plan.invest(uni, xpToLevelUp(uni), goal.key, `Dovršava nivo ${uni.level + 1}`);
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
    plan.skip(goal.key, `Svi univerziteti su već na nivou ${goal.threshold} ili više.`);
    return;
  }
  const cheapest = below.map((uni) => ({ uni, cost: xpToLevelUp(uni) * UNIVERSITY_XP_POINT_COST })).sort((l, r) => l.cost - r.cost)[0];
  const step = `Sljedeći nivo univerziteta ${cheapest.uni.name} (${cheapest.uni.level} -> ${cheapest.uni.level + 1}) košta oko ${eur(cheapest.cost)}`;
  const cap = plan.universityCap();
  if (exceedsUniversityCap(cheapest.uni, cheapest.cost, cap)) {
    const raised = cap > directive.maxPerUniversity ? ` (podignuto zbog manjka radnika sa ${eur(directive.maxPerUniversity)})` : '';
    plan.skip(goal.key, `${step}; u potezu je već uloženo ${eur(cheapest.uni.spent)}, ukupno `
      + `${eur(cheapest.uni.spent + cheapest.cost)} je više od ograničenja po univerzitetu ${eur(cap)}${raised}.`);
    return;
  }
  plan.skip(goal.key, `${step}, a ostalo je ${eur(plan.remaining)}; novac ostaje u kasi i skuplja se za sljedeće poteze.`);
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
    if (!plan.invest(best, xpToLevelUp(best), goal.key, `Nivo ${best.level + 1}: više diplomaca`, extra)) blocked.add(best.id);
  }
  if (plan.actions.length === before) explainNoGraduates(plan, goal, directive);
}

// Najvise jedan univerzitet po potezu (REQ-SW-314); ako fali novac — rezervacija (REQ-SW-727).
// Drzava ili clanica KF bez ijednog univerziteta dobija prvi u najvecem gradu i ispod praga (REQ-SW-715, Issue #25).
function runNewUniversity(plan, goal) {
  const cities = pickNewUniversityCities(plan, goal);
  if (cities.length === 0) {
    plan.skip(goal.key, `Nema neokupiranog grada od ${goal.threshold} stanovnika bez univerziteta.`);
    return;
  }
  const target = cities[0];
  const cost = resolveBuildCost(0);
  if (plan.build(target, cost, goal.key, `Grad bez univerziteta (${target.population} stanovnika)`)) return;
  markUniversitySave(plan, target, cost);
}

function runWiderGrowth(plan, directive, goalKey, label) {
  runWiderGrowthImpl(plan, directive, goalKey, label, runMoreGraduates);
}

function runPartialSurplusXp(plan) {
  runPartialSurplusXpImpl(plan, { xpToLevelUp, maxSteps: MAX_GRADUATE_STEPS });
}

function runSurplus(plan, directive) {
  runSurplusImpl(plan, directive, runMoreGraduates, { xpToLevelUp, maxSteps: MAX_GRADUATE_STEPS });
}

function runLaborShortage(plan, goal, directive) {
  runLaborShortageImpl(plan, goal, directive, runMoreGraduates);
}

const GOAL_RUNNERS = Object.freeze({
  keep_level: runKeepLevel,
  finish_level: runFinishLevel,
  more_graduates: runMoreGraduates,
  new_university: runNewUniversity,
  labor_shortage: runLaborShortage,
  science_centers: runScienceCenters
});

export {
  GOAL_RUNNERS,
  KEEP,
  MAX_GRADUATE_STEPS,
  NO_UNIVERSITY,
  SURPLUS_UNIVERSITY_LEVEL,
  SURPLUS_UNIVERSITY_POPULATION,
  createPlan,
  eur,
  explainNoGraduates,
  runFinishLevel,
  runKeepLevel,
  runLaborShortage,
  runMoreGraduates,
  runNewUniversity,
  runPartialSurplusXp,
  runSurplus,
  runWiderGrowth,
  xpToKeep,
  xpToLevelUp
};
