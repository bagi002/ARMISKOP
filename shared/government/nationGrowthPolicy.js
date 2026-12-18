import { MAX_BIRTH_SHARE_POINTS_PER_ACTION, resolveBirthShareDelta, resolveBirthShareInvestmentCost } from '../economy/birthSharePolicy.js';
import { resolveBirthWeight } from '../economy/populationPolicy.js';
import { isCityEligible } from './ministryDirectiveCore.js';

// Ulaganje u svoju naciju dok ona nije vecina u gradovima drzave (REQ-SW-934, Issue #423): postojece ulaganje u
// udio rodjenih, po istoj cijeni i iz iste kase. Brojke cekaju potvrdu vlasnika.
const NATION_GROWTH_GOAL = 'own_nation';
const NATION_GROWTH = Object.freeze({
  label: 'Vecina svoje nacije u gradovima',
  // Pocinje ispod 50%; jednom pokrenuto traje do 55% (histereza).
  startPercent: 50,
  stopPercent: 55,
  // Jacina 0.4..1 prema manjku do 50%.
  baseIntensity: 0.4,
  // Dio dozvoljenog budzeta ministra prije ostalih ciljeva: 0.8 x jacina; sa ostatkom ukupno najvise 75%. U ratu upola manje.
  potShare: 0.8,
  maxPotShare: 0.75,
  warFactor: 0.5,
  // Pomak priliva ka kasi Infrastruktura u miru: 12 p.p. x jacina (REQ-SW-935).
  budgetPoints: 12,
  takenCityFactor: 1.25
});
const STEP_POINTS = 1;
const MIN_POINTS = 0.05;
const FULL_SHARE = 99.99;

const round2 = (value) => Math.round(value * 100) / 100;

// Vraca { sharePercent, intensity, potShare, budgetPoints, atWar } ili null kada cilj ne vazi.
function resolveNationGrowth({ ownPopulation = 0, totalPopulation = 0, wasActive = false, atWar = false } = {}) {
  if (!(totalPopulation > 0)) return null;
  const sharePercent = (Math.max(0, ownPopulation) / totalPopulation) * 100;
  if (sharePercent >= (wasActive ? NATION_GROWTH.stopPercent : NATION_GROWTH.startPercent)) return null;
  const deficit = Math.max(0, NATION_GROWTH.startPercent - sharePercent) / NATION_GROWTH.startPercent;
  const intensity = NATION_GROWTH.baseIntensity + (1 - NATION_GROWTH.baseIntensity) * deficit;
  const potShare = Math.min(NATION_GROWTH.maxPotShare, NATION_GROWTH.potShare * intensity);
  return {
    sharePercent: round2(sharePercent),
    intensity: round2(intensity),
    potShare: round2(potShare * (atWar ? NATION_GROWTH.warFactor : 1)),
    budgetPoints: atWar ? 0 : Math.round(NATION_GROWTH.budgetPoints * intensity),
    atWar: Boolean(atWar)
  };
}

const costOf = (city, points) => resolveBirthShareInvestmentCost(city.birthPercent, city.population, points) * (Number(city.costFactor) || 1);

// Najvise poena za iznos (inverz kvadratne cijene resolveBirthShareInvestmentCost).
function affordableBirthPoints(city, amount) {
  const base = costOf({ ...city, birthPercent: 0 }, 1) / 1.005;
  if (amount <= 0 || base <= 0) return 0;
  const linear = 1 + city.birthPercent / 100;
  return 100 * (Math.sqrt(linear * linear + (2 * amount) / (100 * base)) - linear);
}

// Korist: blizu vecine, veliki grad sa mnogo rodjenih, oduzet grad, i sto manji sadasnji udio u rodjenima.
function cityValue(city, maxWeight) {
  const own = Number(city.ownSharePercent) || 0;
  const closeness = own < NATION_GROWTH.startPercent ? own / NATION_GROWTH.startPercent : Math.max(0, 1 - (own - NATION_GROWTH.startPercent) / 10);
  const size = maxWeight > 0 ? Math.sqrt(resolveBirthWeight(city) / maxWeight) : 0;
  return (0.5 + closeness) * (1 + size) * (city.isTaken ? NATION_GROWTH.takenCityFactor : 1)
    * (100 - city.birthPercent) / (100 + city.birthPercent);
}

// AI drzava ulaze u sve gradove koji su zvanicno njeni; za okupirane i za drzavu igraca vaze filteri mandata.
function isNationCity(city, nation, directive) {
  return (nation.isAi && !city.isOccupied) || isCityEligible(city, directive);
}

function describeReason(nation, city, birthBefore) {
  return `Nasa nacija ${nation.sharePercent.toFixed(1)}% stanovnika gradova drzave (cilj vecina); u gradu ${Math.round(city.ownSharePercent ?? 0)}%, rodjenih bilo ${birthBefore.toFixed(1)}%`;
}

// plan: createPlan infrastrukture (remaining, cities sa spent, actions, skip). Trosi najvise limit; ponovni poziv
// nastavlja od vec dignutog udjela i dopunjava istu akciju grada.
function runNationGrowth(plan, nation, cities, directive, limit) {
  if (!nation) return 0;
  const raised = new Map(plan.actions.filter((action) => action.goal === NATION_GROWTH_GOAL).map((action) => [action.cityId, action]));
  const byId = new Map(plan.cities.map((city) => [city.id, city]));
  const open = cities.filter((city) => Number.isFinite(city.birthPercent) && isNationCity(city, nation, directive))
    .map((city) => ({
      ...city, entry: byId.get(city.id) ?? { spent: raised.get(city.id)?.cost ?? 0 }, start: city.birthPercent,
      birthPercent: raised.get(city.id)?.levelAfter ?? city.birthPercent
    }));
  const maxWeight = Math.max(0, ...open.map(resolveBirthWeight));
  const budget = Math.max(0, Math.min(plan.remaining, limit));
  let left = budget;
  const blocked = new Set();
  for (let step = 0; step < open.length * MAX_BIRTH_SHARE_POINTS_PER_ACTION * 2 && left > 0; step += 1) {
    const best = open.filter((city) => !blocked.has(city.id) && city.birthPercent < FULL_SHARE)
      .sort((l, r) => cityValue(r, maxWeight) - cityValue(l, maxWeight) || l.id - r.id)[0];
    if (!best) break;
    const cap = directive.maxPerCity > 0 ? directive.maxPerCity - best.entry.spent : Infinity;
    const points = Math.min(resolveBirthShareDelta(best.birthPercent, STEP_POINTS), affordableBirthPoints(best, Math.min(left, cap)));
    if (points < MIN_POINTS) { blocked.add(best.id); continue; }
    const cost = costOf(best, points);
    best.birthPercent += points;
    best.entry.spent += cost;
    left -= cost;
  }
  open.filter((city) => city.birthPercent > city.start).forEach((city) => {
    const points = city.birthPercent - city.start;
    const result = { points, cost: costOf({ ...city, birthPercent: city.start }, points), levelAfter: city.birthPercent };
    if (raised.has(city.id)) {
      Object.assign(raised.get(city.id), result);
      return;
    }
    plan.actions.push({
      type: 'birth_share', goal: NATION_GROWTH_GOAL, goalLabel: NATION_GROWTH.label, reason: describeReason(nation, city, city.start),
      cityId: city.id, cityName: city.name, levelBefore: city.start, ...result
    });
  });
  const spent = budget - left;
  plan.remaining -= spent;
  if (spent <= 0 && !raised.size) plan.skip(NATION_GROWTH_GOAL, `Nasa nacija je ${nation.sharePercent.toFixed(1)}% stanovnika gradova drzave, ali nema novca ili grada za ulaganje u rodjene.`);
  return spent;
}

// Prvi prolaz prije ciljeva mandata: potShare dozvoljenog budzeta. Drugi, poslije ciljeva i samo u miru: neutroseni
// ostatak, dok ukupno ne dodje do maxPotShare.
function createNationStages(plan, nation, cities, directive, available) {
  let spent = 0;
  return {
    first() { spent = nation ? runNationGrowth(plan, nation, cities, directive, available * nation.potShare) : 0; },
    rest() {
      if (nation && !nation.atWar && spent > 0) runNationGrowth(plan, nation, cities, directive, available * NATION_GROWTH.maxPotShare - spent);
    }
  };
}

export { NATION_GROWTH, NATION_GROWTH_GOAL, affordableBirthPoints, createNationStages, resolveNationGrowth };
