import { INFRASTRUCTURE_DECAY_RATE } from '../economy/infrastructurePolicy.js';
import { INFRASTRUCTURE_DIRECTIVE_POLICY } from './infrastructureDirectivePolicy.js';
import {
  SURPLUS_GOAL, isCityEligible, labelPlanEntries, priorityFirst, resolveMinisterBudget, runSurplusStage
} from './ministryDirectiveCore.js';

// Planer ministra infrastrukture (REQ-SW-313). cities: [{ id, name, population, infrastructure, isOccupied,
// ownSharePercent, costFactor }]. Cena poena kao rucno ulaganje: 0.1 * max(P, 1000) * (1 + L/100) * popust vlade.
const KEEP = 1 - INFRASTRUCTURE_DECAY_RATE;
const BIRTH_STEP = 2;
const MAX_BIRTH_STEPS = 400;
const MIN_POINTS = 0.01;

function baseCost(city) {
  return 0.1 * Math.max(1000, Number(city.population) || 0) * (Number(city.costFactor) || 1);
}

function pointsCost(city, points) {
  const level = city.infrastructure;
  return baseCost(city) * (points + (points * level + (points * (points - 1)) / 2) / 100);
}

// Najvise poena za zadati iznos (inverz kvadratne cene).
function affordablePoints(city, amount) {
  if (amount <= 0) return 0;
  const base = baseCost(city);
  const a = base / 200;
  const b = base * (1 + (city.infrastructure - 0.5) / 100);
  return Math.max(0, (-b + Math.sqrt(b * b + 4 * a * amount)) / (2 * a));
}

function createPlan(cities, directive, available) {
  const plan = {
    remaining: available,
    cities: cities.filter((city) => isCityEligible(city, directive)).map((city) => ({ ...city, spent: 0 })),
    actions: [],
    skipped: [],
    invest(city, wantedPoints, goal, reason) {
      const cap = directive.maxPerCity > 0 ? directive.maxPerCity - city.spent : Infinity;
      const points = Math.min(wantedPoints, affordablePoints(city, Math.min(plan.remaining, cap)));
      if (points < MIN_POINTS) return 0;
      const cost = pointsCost(city, points);
      const levelBefore = city.infrastructure;
      city.infrastructure += points;
      city.spent += cost;
      plan.remaining -= cost;
      const existing = plan.actions.find((action) => action.cityId === city.id && action.goal === goal);
      if (existing) {
        Object.assign(existing, { points: existing.points + points, cost: existing.cost + cost, levelAfter: city.infrastructure });
      } else {
        plan.actions.push({ type: 'infrastructure', goal, reason, cityId: city.id, cityName: city.name, points, cost, levelBefore, levelAfter: city.infrastructure });
      }
      return points;
    },
    skip(goal, text) {
      plan.skipped.push({ goal, text });
    }
  };
  return plan;
}

function runKeepLevel(plan, goal, directive) {
  [...plan.cities].sort(priorityFirst(directive, (l, r) => r.population - l.population)).forEach((city) => {
    if (plan.remaining <= 0) return;
    plan.invest(city, (city.infrastructure * INFRASTRUCTURE_DECAY_RATE) / KEEP, goal.key, `Infrastruktura ne pada sa ${city.infrastructure.toFixed(1)}`);
  });
}

function runRaiseLow(plan, goal, directive) {
  const target = goal.threshold;
  const below = plan.cities.filter((city) => city.infrastructure * KEEP < target);
  if (below.length === 0) plan.skip(goal.key, `Nijedan grad nema infrastrukturu ispod ${target}.`);
  [...below].sort(priorityFirst(directive, (l, r) => l.infrastructure - r.infrastructure)).forEach((city) => {
    if (plan.remaining <= 0) return;
    plan.invest(city, target / KEEP - city.infrastructure, goal.key, `Dize sa ${city.infrastructure.toFixed(1)} ka cilju ${target}`);
  });
}

// Privlacnost za rodjene raste sa (L/100)^2 * sqrt(P): bira grad sa najvecim prirastom tezine po evru.
function runBirths(plan, goal) {
  const cap = goal.threshold / KEEP;
  const blocked = new Set();
  const before = plan.actions.length;
  const value = (city) => ((2 * city.infrastructure + BIRTH_STEP) * BIRTH_STEP * Math.sqrt(Math.max(100, city.population))) / pointsCost(city, BIRTH_STEP);
  for (let step = 0; step < MAX_BIRTH_STEPS && plan.remaining > 0; step += 1) {
    const best = plan.cities
      .filter((city) => !blocked.has(city.id) && city.infrastructure < cap - MIN_POINTS && city.population > 0)
      .sort((left, right) => value(right) - value(left))[0];
    if (!best) break;
    if (plan.invest(best, Math.min(BIRTH_STEP, cap - best.infrastructure), goal.key, 'Najvise rodjenih po ulozenom evru') <= 0) blocked.add(best.id);
  }
  if (plan.actions.length > before || plan.remaining <= 0) return;
  plan.skip(goal.key, blocked.size > 0
    ? 'Gradovima ispod cilja je dostignut limit po gradu za ovaj potez.'
    : `Svi gradovi su vec na infrastrukturi ${goal.threshold} ili vise.`);
}

const GOAL_RUNNERS = Object.freeze({ keep_level: runKeepLevel, raise_low: runRaiseLow, births: runBirths });
// Ulaganje viska (REQ-SW-506): infrastruktura po najvise rodjenih po evru, preko praga cilja "Rodjeni".
const SURPLUS_INFRASTRUCTURE_LEVEL = 200;

function planInfrastructureMinister({ cities = [], pot = 0, directive }) {
  const available = resolveMinisterBudget(directive, pot);
  const plan = createPlan(cities, directive, available);
  directive.goals.filter((goal) => goal.enabled && GOAL_RUNNERS[goal.key]).forEach((goal) => {
    if (plan.remaining > 0) GOAL_RUNNERS[goal.key](plan, goal, directive);
  });
  runSurplusStage(plan, pot, directive, (stage) => runBirths(stage, { key: SURPLUS_GOAL, threshold: SURPLUS_INFRASTRUCTURE_LEVEL }));
  const spent = available - plan.remaining;
  return {
    pot,
    available,
    spent,
    remaining: plan.remaining,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    actions: labelPlanEntries(plan.actions, INFRASTRUCTURE_DIRECTIVE_POLICY.findGoal),
    skipped: labelPlanEntries(plan.skipped, INFRASTRUCTURE_DIRECTIVE_POLICY.findGoal)
  };
}

export { planInfrastructureMinister };
