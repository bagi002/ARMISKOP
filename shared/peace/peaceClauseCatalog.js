import { allocateLargestRemainder } from '../economy/largestRemainder.js';

// Tipovi odredbi koje se mogu dodati u novi sporazum. 'general' (slobodan tekst bez
// posledica) postoji samo u starim zapisima i vise se ne prihvata.
const PEACE_CLAUSE_TYPES = [
  'territory_transfer',
  'territory_restoration',
  'state_restoration',
  'reparation',
  'lump_sum_payment',
  'income_tribute',
  'disarmament',
  'arms_limitation',
  'non_aggression',
  'demilitarized_zone',
  'confederation_withdrawal',
  'confederation_territory_assign'
];
const LEGACY_PEACE_CLAUSE_TYPES = ['general'];
const PEACE_OBLIGATION_TYPES = ['income_tribute', 'arms_limitation', 'non_aggression', 'demilitarized_zone'];

const PEACE_WEAPON_CATEGORIES = {
  small_arms: 'Puške',
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const PEACE_CLAUSE_LIMITS = {
  obligationMonths: { min: 3, max: 240, step: 3 },
  tributePercent: { min: 1, max: 50 },
  disarmamentPercent: { min: 1, max: 100 },
  maxQuantity: { min: 0, max: 1000000 },
  zoneCells: { min: 1, max: 2000 },
  installments: { min: 1, max: 120 }
};

function isValidObligationMonths(value) {
  const months = Number(value);
  const { min, max, step } = PEACE_CLAUSE_LIMITS.obligationMonths;
  return Number.isInteger(months) && months >= min && months <= max && months % step === 0;
}

function isIntegerInRange(value, { min, max }) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max;
}

// Potez obaveze: vazi od poteza potpisivanja do (bez) poteza isteka; potez = 3 meseca.
function resolveObligationEnd({ turnNumber, currentYear, currentMonth }, months) {
  const absoluteMonth = Number(currentYear) * 12 + (Number(currentMonth) - 1) + Number(months);
  return {
    turnNumber: Number(turnNumber) + Number(months) / 3,
    year: Math.floor(absoluteMonth / 12),
    month: (absoluteMonth % 12) + 1
  };
}

function isObligationActive({ startsTurnNumber, untilTurnNumber }, turnNumber) {
  return Number(startsTurnNumber) <= Number(turnNumber) && Number(untilTurnNumber) > Number(turnNumber);
}

// Razoruzanje: ukupno round(kolicina x procenat) komada, raspodeljeno po stekovima
// srazmerno kolicini (najveci ostatak), tako da nijedan stek ne izgubi vise nego sto ima.
function resolveDisarmamentRemoval(stacks, percent) {
  const total = stacks.reduce((sum, stack) => sum + Number(stack.quantity), 0);
  const toRemove = Math.min(total, Math.round((total * Number(percent)) / 100));
  const parts = allocateLargestRemainder(toRemove, stacks.map((stack) => Number(stack.quantity)));
  return {
    total,
    removed: toRemove,
    stacks: stacks.map((stack, index) => ({ id: stack.id, quantity: Number(stack.quantity), remove: parts[index] ?? 0 }))
  };
}

function resolveTributeAmount(grossIncome, percent) {
  const income = Number(grossIncome);
  if (!Number.isFinite(income) || income <= 0) return 0;
  return (income * Number(percent)) / 100;
}

export {
  LEGACY_PEACE_CLAUSE_TYPES,
  PEACE_CLAUSE_LIMITS,
  PEACE_CLAUSE_TYPES,
  PEACE_OBLIGATION_TYPES,
  PEACE_WEAPON_CATEGORIES,
  isIntegerInRange,
  isObligationActive,
  isValidObligationMonths,
  resolveDisarmamentRemoval,
  resolveObligationEnd,
  resolveTributeAmount
};
