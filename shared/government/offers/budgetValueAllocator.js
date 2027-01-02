import { bestReturn } from './offerCurve.js';
import { VALUE_RATES, resolveReserveValue } from './valueRates.js';

// Premijer bira po vrijednosti (REQ-SW-1526): svaki sljedeći dio novca ide ponudi koja po EUR vrijedi najviše, dok ne
// ponestane novca ili dok novac u rezervi ne vrijedi više. Nijedna kasa nema propisan najmanji ni najveći udio.
const STEPS = 100;

// Nagli rast kase se teško dobro potroši: što je dalje od prošlog udjela, isti EUR vrijedi manje.
function jumpFactor(key, amount, { previousShares, mandatory, incomeCycle }) {
  if (!previousShares || !(incomeCycle > 0)) return 1;
  const share = ((mandatory[key] ?? 0) + amount) / incomeCycle;
  return 1 / (1 + VALUE_RATES.jumpCost * Math.max(0, share - (previousShares[key] ?? 0) / 100));
}

// input = { available, obligations, offers: { [kasa]: ponuda }, weights, mandatory, incomeCycle, previousShares, floors }.
// floors: iznosi koji idu prvi (npr. prvi univerzitet). Vraća { amounts, gains, reserve, reserveValue, next }.
function allocateByValue({ available, obligations, offers, weights = {}, floors = {}, ...context }) {
  const keys = Object.keys(offers);
  const amounts = Object.fromEntries(keys.map((key) => [key, Math.max(0, floors[key] ?? 0)]));
  const gains = Object.fromEntries(keys.map((key) => [key, 0]));
  let left = Math.max(0, available - keys.reduce((sum, key) => sum + amounts[key], 0));
  const step = left / STEPS;
  const gainOf = (key) => bestReturn(offers[key], amounts[key]) * (weights[key] ?? 1) * jumpFactor(key, amounts[key], context);
  const current = Object.fromEntries(keys.map((key) => [key, gainOf(key)]));
  for (let index = 0; index < STEPS && step > 0; index += 1) {
    const pick = keys.reduce((best, key) => (current[key] > current[best] ? key : best), keys[0]);
    if (!(current[pick] > resolveReserveValue(left - step, obligations))) break;
    amounts[pick] += step;
    gains[pick] = current[pick];
    left -= step;
    current[pick] = gainOf(pick);
  }
  return { amounts, gains, reserve: left, reserveValue: resolveReserveValue(left, obligations), next: current };
}

export { allocateByValue };
