import { allocateLargestRemainder } from '../economy/largestRemainder.js';
import { STATE_BUDGET } from '../economy/stateBudgetPolicy.js';

// Prednost kase u ostatku priliva posle obaveznog (REQ-SW-736). Kasa sa priority = { need, label } dobija
// najmanje PRIORITY_SHARE ostatka, ali nikad vise nego sto joj jos fali; drugi dio ostaje ostalim kasama.
const PRIORITY_SHARE = 0.5;

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Donja granica po kasi u cijelim procentima priliva ciklusa (zbir zaokruzen navise). Kada vojska ulaze visak (rat / separatizam) prednosti nema.
function resolvePriorityFloors(remaining, lines, incomeCycle) {
  if (lines.some((line) => line.key === STATE_BUDGET.MILITARY && line.invests)) return lines.map(() => 0);
  const wanted = lines.map((line) => Math.max(0, ((Number(line.priority?.need) || 0) / incomeCycle) * 100));
  const total = wanted.reduce((sum, value) => sum + value, 0);
  const pool = Math.max(0, remaining) * PRIORITY_SHARE;
  return allocateLargestRemainder(Math.ceil(Math.min(total, pool) - 1e-6), wanted);
}

// splitFn je redovna raspodjela. Kasa kojoj ona da manje od granice dobija granicu, a ostatak se
// redovno dijeli medju ostalima, pa zbir ostaje isti kao bez prednosti.
function applyPriorityFloors(splitFn, remaining, lines, incomeCycle, current) {
  const base = splitFn(remaining, lines, incomeCycle, current);
  const floors = resolvePriorityFloors(remaining, lines, incomeCycle);
  const priorityNotes = lines.flatMap((line, index) => (floors[index] <= 0 ? [] : [
    `Prednost: ${line.label} dobija najmanje ${floors[index]}% priliva (${line.priority.label}, fali jos ${eur(line.priority.need)}).`
  ]));
  const held = floors.map((floor, index) => (floor > base.split[index] ? floor : 0));
  const heldTotal = held.reduce((sum, value) => sum + value, 0);
  if (heldTotal <= 0) return { ...base, floors, priorityNotes };
  const others = lines.map((line, index) => (
    held[index] > 0 ? { ...line, desired: 0, fromBalance: 0, weight: 0, invests: false } : line
  ));
  const rest = splitFn(remaining - heldTotal, others, incomeCycle, current);
  return {
    ...rest,
    split: rest.split.map((value, index) => value + held[index]),
    floors,
    priorityNotes
  };
}

// Minimumi zavrsne korekcije: prednost vazi i posle inercije, a podizanje njene kase ne smije uzeti obavezno ostalih.
function withPriorityMinimums(minimums, lines, mandatory, floors) {
  if (!floors.some((floor) => floor > 0)) return minimums;
  return Object.fromEntries(lines.map(({ key }, index) => [key, Math.max(minimums[key], mandatory[index] + floors[index])]));
}

export { PRIORITY_SHARE, applyPriorityFloors, resolvePriorityFloors, withPriorityMinimums };
