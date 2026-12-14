import { allocateLargestRemainder } from '../economy/largestRemainder.js';

// Prednost kase u ostatku priliva posle obaveznog (REQ-SW-736), i u miru i u ratu (REQ-SW-758).
// Kasa sa priority = { need, target, reserved, label } dobija najmanje PRIORITY_SHARE
// ostatka, ali nikad vise nego sto joj jos fali; drugi dio ostaje ostalim kasama.
const PRIORITY_SHARE = 0.5;

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Donja granica po kasi u cijelim procentima priliva ciklusa (zbir zaokruzen navise).
function resolvePriorityFloors(remaining, lines, incomeCycle) {
  const wanted = lines.map((line) => Math.max(0, ((Number(line.priority?.need) || 0) / incomeCycle) * 100));
  const total = wanted.reduce((sum, value) => sum + value, 0);
  const pool = Math.max(0, remaining) * PRIORITY_SHARE;
  return allocateLargestRemainder(Math.ceil(Math.min(total, pool) - 1e-6), wanted);
}

// Napomena odluke: koliko je rezervisano, koliko fali i zasto uplata eventualno izostaje (REQ-SW-758).
function describePriority({ label, priority }, floor, blocked = 'priliv ide na obaveze') {
  const reserve = priority.target ? `rezervisano ${eur(priority.reserved)} od ${eur(priority.target)}, ` : '';
  const state = `${priority.label}, ${reserve}fali jos ${eur(priority.need)}`;
  return floor > 0
    ? `Prednost: ${label} dobija najmanje ${floor}% priliva (${state}).`
    : `Prednost: ${label} bez nove uplate, ${blocked}; rezerva se prenosi (${state}).`;
}

// splitFn je redovna raspodjela. Kasa kojoj ona da manje od granice dobija granicu, a ostatak se
// redovno dijeli medju ostalima, pa zbir ostaje isti kao bez prednosti.
function applyPriorityFloors(splitFn, remaining, lines, incomeCycle, current) {
  const base = splitFn(remaining, lines, incomeCycle, current);
  const floors = resolvePriorityFloors(remaining, lines, incomeCycle);
  const priorityNotes = lines.flatMap((line, index) => (line.priority ? [describePriority(line, floors[index])] : []));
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

export { PRIORITY_SHARE, applyPriorityFloors, describePriority, resolvePriorityFloors, withPriorityMinimums };
