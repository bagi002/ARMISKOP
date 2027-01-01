import { ARMY_UPKEEP_RATE_PER_TURN } from '../../weapons/armyReadinessPolicy.js';
import { EMPTY_OFFER, offerFromFunction } from './offerCurve.js';
import { expectedLoss } from './neighborThreat.js';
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
  const missing = Math.max(0, rival.strength * (1 + OVERTAKE_MARGIN) - own - allied) * pricePerPoint;
  const ease = income / (income + missing);
  return {
    id: rival.id, name: rival.name, strength: rival.strength, rivalry: rival.rivalry, ease,
    target: rival.strength * (1 + OVERTAKE_MARGIN * ease),
    worth: VALUE_RATES.rivalGoalWorth * rival.rivalry * income * factor
  };
}

// Snaga saveznika se broji, pa država sa saveznicima manje ulaže u cilj.
function goalValue(goal, strength) {
  return goal ? goal.worth / (1 + Math.exp(-GOAL_SHARPNESS * (strength / goal.target - 1))) : 0;
}

// env: { neighbors, own, allied, rivals }; income po potezu; budget: sav novac ciklusa.
function planDefenseOffer({ env, income, cycleTurns, budget, pricePerPoint = VALUE_RATES.armyPointPrice, goalFactor = 1, allowed = true }) {
  if (!allowed) return { offer: EMPTY_OFFER, goal: null };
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
  const offer = offerFromFunction(valueOf, budget, { what: () => what });
  // Obećanje odbrane je kupljena snaga u vojnim poenima (REQ-SW-1527).
  return { offer: { ...offer, steps: offer.steps.map((step) => ({ ...step, gain: step.cost / pricePerPoint })) }, goal };
}

export { pickRival, planDefenseOffer, resolveRivalGoal };
