import { ARMY_UPKEEP_RATE_PER_TURN } from '../../weapons/armyReadinessPolicy.js';
import { EMPTY_OFFER, offerFromFunction } from './offerCurve.js';
import { expectedLoss, uncertaintyOver } from './neighborThreat.js';
import { VALUE_RATES, resolveDiscount } from './valueRates.js';

// Ponuda ministra odbrane (REQ-SW-1524): koliko nova snaga smanjuje očekivani gubitak od rata, plus vrijednost cilja
// da se stigne ili pretekne suparnik. Bez neprijatelja ponuda ne vrijedi skoro ništa, a dovoljno jaka vojska sama smiri trku.
const GOAL_SHARPNESS = 6;
const OVERTAKE_MARGIN = 0.5;

// Suparnik čije sustizanje najviše vrijedi; rivalry 0..1 dolazi iz odnosa ili iz unutrašnjeg rizika.
function pickRival(rivals) {
  return rivals.filter((rival) => rival.strength > 0 && rival.rivalry > 0)
    .sort((left, right) => right.rivalry * right.strength - left.rivalry * left.strength)[0] ?? null;
}

// Cilj snage prema suparniku: država kojoj je to lako cilja i da ga pretekne (napomena vlasnika uz #1159).
function resolveRivalGoal({ rivals, own, allied, income, pricePerPoint, factor = 1 }) {
  const rival = pickRival(rivals);
  if (!rival || !(income > 0)) return null;
  // Suparnik može biti i dio onih koje inače brojimo kao saveznike: konfederacija kad se republika priprema (REQ-SW-1806).
  const excluded = rival.excludedAllied ?? 0;
  const missing = Math.max(0, rival.strength * (1 + OVERTAKE_MARGIN) - own - (allied - excluded)) * pricePerPoint;
  const ease = income / (income + missing);
  return {
    id: rival.id, name: rival.name, strength: rival.strength, rivalry: rival.rivalry, ease, excluded,
    target: rival.strength * (1 + OVERTAKE_MARGIN * ease),
    worth: VALUE_RATES.rivalGoalWorth * rival.rivalry * income * factor
  };
}

// Snaga saveznika se broji, pa država sa saveznicima manje ulaže u cilj.
function goalValue(goal, strength) {
  return goal ? goal.worth / (1 + Math.exp(-GOAL_SHARPNESS * ((strength - goal.excluded) / goal.target - 1))) : 0;
}

// Koliko sopstvene vojske vrijedi održavati (REQ-SW-1532): manja vojska štedi održavanje i plate, a nosi veću opasnost i
// udaljava od cilja. Rasformirano se ne vraća odmah: što bi se vojska duže obnavljala, to država gleda dalje unaprijed i
// odnosi su neizvjesniji. worth = koliko bi isti EUR vrijedio drugdje; ušteda traje godinama, a prolazna nestašica ne, pa
// uštedjeni EUR nikad ne vrijedi više od jednog EUR. Vraća snagu od 0 do sadašnje.
const KEEP_STEPS = 40;

function resolveKeptStrength({ env, goal, income, cycleTurns, pricePerPoint, keepCostPerPoint, worth }) {
  const saving = (Math.min(1, Math.max(0, worth)) * Math.max(0, keepCostPerPoint)) / resolveDiscount();
  const valueOf = (strength) => {
    const rebuildTurns = ((env.own - strength) * pricePerPoint) / Math.max(1, income);
    const loss = expectedLoss(env.neighbors, strength + env.allied, income, { uncertainty: uncertaintyOver(rebuildTurns, cycleTurns) });
    return goalValue(goal, strength + env.allied) - loss - saving * strength;
  };
  let best = { strength: env.own, value: valueOf(env.own) };
  for (let step = KEEP_STEPS - 1; step >= 0; step -= 1) {
    const strength = (env.own * step) / KEEP_STEPS;
    const value = valueOf(strength);
    if (value > best.value) best = { strength, value };
  }
  return best.strength;
}

// env: { neighbors, own, allied, rivals }; income po potezu; budget: sav novac ciklusa.
// maxStrength: najveća sopstvena snaga koju limit konfederacije dozvoljava (REQ-SW-1808).
function planDefenseOffer({ env, income, cycleTurns, budget, pricePerPoint = VALUE_RATES.armyPointPrice, keepCostPerPoint = 0, goalFactor = 1, allowed = true, maxStrength = null }) {
  if (!allowed) return { offer: EMPTY_OFFER, goal: null, keptStrength: () => env.own };
  const base = env.own + env.allied;
  const goal = resolveRivalGoal({ ...env, income: income * cycleTurns, pricePerPoint, factor: goalFactor });
  const loss = expectedLoss(env.neighbors, base, income);
  // Kupljena snaga se dalje održava: dio vrijednosti odlazi na trajni trošak.
  const lasting = resolveDiscount() / (resolveDiscount() + ARMY_UPKEEP_RATE_PER_TURN);
  const valueOf = (spend) => {
    const own = base + spend / pricePerPoint;
    return (loss - expectedLoss(env.neighbors, own, income) + goalValue(goal, own) - goalValue(goal, base)) * lasting;
  };
  const what = goal && goal.rivalry > 0.5 ? `snaga prema državi ${goal.name}` : 'odvraćanje napada';
  const spendable = maxStrength === null ? budget : Math.min(budget, Math.max(0, maxStrength - env.own) * pricePerPoint);
  const offer = offerFromFunction(valueOf, spendable, { what: () => what });
  // Obećanje odbrane je kupljena snaga u vojnim poenima (REQ-SW-1527).
  return {
    offer: { ...offer, steps: offer.steps.map((step) => ({ ...step, gain: step.cost / pricePerPoint })) }, goal,
    keptStrength: (worth) => resolveKeptStrength({ env, goal, income, cycleTurns, pricePerPoint, keepCostPerPoint, worth })
  };
}

export { pickRival, planDefenseOffer, resolveRivalGoal };
