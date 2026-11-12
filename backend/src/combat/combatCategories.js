import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';

const AIRCRAFT = 'aircraft';
const HELICOPTERS = 'helicopters';
const PVO = 'pvo';
const ARTILLERY = 'artillery';
const ARMORED_VEHICLES = 'armored_vehicles';
const TANKS = 'tanks';
// Puske (REQ-SW-322) su kopneno naoruzanje: gadjaju kopno, meta su kopnenog fonda i zauzimaju teritoriju.
const SMALL_ARMS = 'small_arms';

const combatCategories = [SMALL_ARMS, ARMORED_VEHICLES, ARTILLERY, TANKS, PVO, HELICOPTERS, AIRCRAFT];

const groundOccupationCategories = new Set([SMALL_ARMS, ARMORED_VEHICLES, TANKS]);
const groundFundTargetCategories = new Set([SMALL_ARMS, ARMORED_VEHICLES, ARTILLERY, TANKS, HELICOPTERS, PVO]);
const groundFundAttackCategories = [SMALL_ARMS, ARTILLERY, ARMORED_VEHICLES, TANKS, HELICOPTERS];
const airDetectionCategories = new Set([AIRCRAFT, HELICOPTERS]);

const airTargetPriorities = [[AIRCRAFT, HELICOPTERS]];

const CANONICAL_DECIMALS = 8;

function canonicalizeCombatNumber(value) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Number(parsed.toFixed(CANONICAL_DECIMALS));
}

function createEmptyCategoryTotals() {
  const totals = {};

  for (const category of combatCategories) {
    totals[category] = { quantity: 0, attack: 0, defense: 0, health: 0, points: 0 };
  }

  return totals;
}

function resolveWeaponQuality(stack) {
  return canonicalizeCombatNumber(resolveWeaponUnitPoints(stack));
}

function summarizeCategoryTotals(stacks) {
  const totals = createEmptyCategoryTotals();

  for (const stack of stacks) {
    const bucket = totals[stack.category];
    const quantity = Number(stack.quantity) || 0;

    if (!bucket || quantity <= 0) {
      continue;
    }

    bucket.quantity += quantity;
    bucket.attack = canonicalizeCombatNumber(bucket.attack + quantity * Number(stack.attack));
    bucket.defense = canonicalizeCombatNumber(bucket.defense + quantity * Number(stack.defense));
    bucket.health = canonicalizeCombatNumber(bucket.health + quantity * Number(stack.health));
    bucket.points = canonicalizeCombatNumber(bucket.points + quantity * resolveWeaponQuality(stack));
  }

  return totals;
}

function countCategoryQuantity(stacks, categories) {
  let quantity = 0;

  for (const stack of stacks) {
    if (categories.has(stack.category)) {
      quantity += Number(stack.quantity) || 0;
    }
  }

  return quantity;
}

export {
  AIRCRAFT,
  ARMORED_VEHICLES,
  ARTILLERY,
  HELICOPTERS,
  PVO,
  SMALL_ARMS,
  TANKS,
  airDetectionCategories,
  airTargetPriorities,
  canonicalizeCombatNumber,
  combatCategories,
  countCategoryQuantity,
  createEmptyCategoryTotals,
  groundFundAttackCategories,
  groundFundTargetCategories,
  groundOccupationCategories,
  resolveWeaponQuality,
  summarizeCategoryTotals
};
