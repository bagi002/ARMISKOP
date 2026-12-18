import { INFRASTRUCTURE_DECAY_RATE } from '../economy/infrastructurePolicy.js';
import { resolveEmploymentAttraction } from '../economy/populationPolicy.js';
import { isAtInfrastructureCeiling, resolveInfrastructureCeiling, resolveKeepPoints } from './infrastructureCeilingPolicy.js';
import { INFRASTRUCTURE_DIRECTIVE_POLICY } from './infrastructureDirectivePolicy.js';
import {
  SURPLUS_GOAL, isCityEligible, labelPlanEntries, priorityFirst, resolveMinisterBudget, runSurplusStage
} from './ministryDirectiveCore.js';
import { createNationStages } from './nationGrowthPolicy.js';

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

// Iznad granice mandata se ne cuva: nivo sam opada 2% po potezu dok ne stigne do nje (REQ-SW-759).
function runKeepLevel(plan, goal, directive) {
  const ceiling = resolveInfrastructureCeiling(directive);
  const above = plan.cities.filter((city) => city.infrastructure >= ceiling + 1).length;
  if (above > 0) plan.skip(goal.key, `Gradovi iznad racionalne granice ${ceiling} (${above}): infrastruktura se pusta da opadne.`);
  [...plan.cities].sort(priorityFirst(directive, (l, r) => r.population - l.population)).forEach((city) => {
    if (plan.remaining <= 0) return;
    plan.invest(city, resolveKeepPoints(city.infrastructure, ceiling), goal.key, `Infrastruktura ne pada sa ${city.infrastructure.toFixed(1)}`);
  });
}

// Tezina grada za rodjene (populationPolicy.resolveBirthWeight) raste sa L^2 x zaposlenost x sqrt(P); rodjeni se dijele
// na cijeli svijet, pa je infrastruktura u gradu sa poslom (REQ-SW-718) vrijednija od iste u gradu bez posla.
function employmentFactor(city) {
  return resolveEmploymentAttraction(city.unemploymentPercent ?? 100);
}

// Prirast tezine za rodjene po evru za BIRTH_STEP poena (sa podom nivoa, da grad od 0 ne ostane zauvijek).
function birthValuePerEuro(city, floorLevel = 0) {
  const level = Math.max(floorLevel, city.infrastructure);
  return ((2 * level + BIRTH_STEP) * BIRTH_STEP * Math.sqrt(Math.max(100, city.population)) * employmentFactor(city))
    / pointsCost(city, BIRTH_STEP);
}

const RAISE_FLOOR_LEVEL = 20;

function runRaiseLow(plan, goal, directive) {
  const target = goal.threshold;
  const below = plan.cities.filter((city) => city.infrastructure * KEEP < target);
  if (below.length === 0) plan.skip(goal.key, `Nijedan grad nema infrastrukturu ispod ${target}.`);
  // Redoslijed: vrijednost za rodjene po evru x zaostatak do cilja (REQ-SW-718), umjesto samo "najslabiji prvi".
  const score = (city) => birthValuePerEuro(city, RAISE_FLOOR_LEVEL) * (1 + (target - city.infrastructure) / Math.max(1, target));
  [...below].sort(priorityFirst(directive, (l, r) => score(r) - score(l))).forEach((city) => {
    if (plan.remaining <= 0) return;
    plan.invest(city, target / KEEP - city.infrastructure, goal.key, `Dize sa ${city.infrastructure.toFixed(1)} ka cilju ${target}`);
  });
}

// Privlacnost za rodjene raste sa (L/100)^2 * sqrt(P): bira grad sa najvecim prirastom tezine po evru.
function runBirths(plan, goal) {
  const cap = goal.threshold / KEEP;
  const blocked = new Set();
  const before = plan.actions.length;
  const value = (city) => birthValuePerEuro(city);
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

// nation (REQ-SW-934): dok svoja nacija nema vecinu, dio budzeta ide prvo u udio rodjenih.
function planInfrastructureMinister({ cities = [], pot = 0, nation = null, directive }) {
  const available = resolveMinisterBudget(directive, pot);
  const plan = createPlan(cities, directive, available);
  const ceiling = resolveInfrastructureCeiling(directive);
  // Svi gradovi na granici: ministar samo cuva nivo i ne trazi priliv preko zelje.
  const saturated = plan.cities.length > 0 && plan.cities.every((city) => isAtInfrastructureCeiling(city.infrastructure, ceiling));
  const nationStages = createNationStages(plan, nation, cities, directive, available);
  nationStages.first();
  directive.goals.filter((goal) => goal.enabled && GOAL_RUNNERS[goal.key]).forEach((goal) => {
    if (plan.remaining > 0) GOAL_RUNNERS[goal.key](plan, goal, directive);
  });
  nationStages.rest();
  // Ulaganje viska (REQ-SW-506): infrastruktura po najvise rodjenih po evru, najvise do granice mandata (REQ-SW-759).
  runSurplusStage(plan, pot, directive, (stage) => runBirths(stage, { key: SURPLUS_GOAL, threshold: ceiling }));
  const spent = available - plan.remaining;
  return {
    pot,
    available,
    spent,
    remaining: plan.remaining,
    saturated,
    eligibleCityCount: plan.cities.length,
    excludedCityCount: cities.length - plan.cities.length,
    actions: labelPlanEntries(plan.actions, INFRASTRUCTURE_DIRECTIVE_POLICY.findGoal),
    skipped: labelPlanEntries(plan.skipped, INFRASTRUCTURE_DIRECTIVE_POLICY.findGoal)
  };
}

export { planInfrastructureMinister };
