import { normalizeStackMergeNumber } from './armyWeaponStackMergeModel.js';

const MONTHS_PER_YEAR = 12;
// Godisnji gubitak baznih performansi po starosnim pojasevima; stanje ne pada ispod floor.
const ARMY_WEAR_PROFILE = Object.freeze({
  bands: [
    { untilYears: 10, ratePerYear: 0.015 },
    { untilYears: 20, ratePerYear: 0.03 },
    { untilYears: Infinity, ratePerYear: 0.05 }
  ],
  floor: 0.25
});
const MARKET_OBSOLESCENCE_PROFILE = Object.freeze({
  bands: [
    { untilYears: 10, ratePerYear: 0.01 },
    { untilYears: 20, ratePerYear: 0.02 },
    { untilYears: Infinity, ratePerYear: 0.04 }
  ],
  floor: 0.4
});
const MODERNIZATION_REFIT_MONTHS = 48;

function normalizeMonth(value) {
  const month = Number(value);
  return Number.isInteger(month) && month >= 1 && month <= 12 ? month : 1;
}

function resolveElapsedMonths(fromYear, fromMonth, toYear, toMonth) {
  const elapsed = (Number(toYear) * MONTHS_PER_YEAR + normalizeMonth(toMonth))
    - (Number(fromYear) * MONTHS_PER_YEAR + normalizeMonth(fromMonth));
  return Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
}

function resolveConditionFactor(ageMonths, profile) {
  const ageYears = Math.max(0, Number(ageMonths) || 0) / MONTHS_PER_YEAR;
  let loss = 0;
  let bandStart = 0;

  for (const band of profile.bands) {
    const span = Math.min(ageYears, band.untilYears) - bandStart;

    if (span <= 0) {
      break;
    }

    loss += span * band.ratePerYear;
    bandStart = band.untilYears;
  }

  return Math.max(profile.floor, 1 - loss);
}

function resolveArmyStackAgeMonths(stack, date) {
  const purchaseYear = stack.purchase_year ?? stack.purchaseYear;

  if (purchaseYear === null || purchaseYear === undefined) {
    return 0;
  }

  return resolveElapsedMonths(purchaseYear, stack.purchase_month ?? stack.purchaseMonth, date.year, date.month);
}

function resolveReserveWearMonths(stack) {
  return Math.max(0, Number(stack.reserve_wear_months ?? stack.reserveWearMonths ?? 0) || 0);
}

// Istrosenost = starost - refit + dodatni meseci iz rezerve (rezerva stari 50% brze).
function resolveArmyStackWearMonths(stack, date) {
  const refitMonths = Math.max(0, Number(stack.refit_months ?? stack.refitMonths ?? 0) || 0);
  return Math.max(0, resolveArmyStackAgeMonths(stack, date) + resolveReserveWearMonths(stack) - refitMonths);
}

function resolveArmyStackCondition(stack, date) {
  return resolveConditionFactor(resolveArmyStackWearMonths(stack, date), ARMY_WEAR_PROFILE);
}

function resolveMarketWeaponCondition(weapon, date) {
  const listedYear = weapon.listed_year ?? weapon.listedYear;

  if (listedYear === null || listedYear === undefined) {
    return 1;
  }

  const ageMonths = resolveElapsedMonths(listedYear, weapon.listed_month ?? weapon.listedMonth, date.year, date.month);
  return resolveConditionFactor(ageMonths, MARKET_OBSOLESCENCE_PROFILE);
}

function readPositive(value, fallbackValue) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : Number(fallbackValue);
}

function resolveBaseStats(row) {
  return {
    attack: readPositive(row.base_attack ?? row.baseAttack, row.attack),
    defense: readPositive(row.base_defense ?? row.baseDefense, row.defense),
    health: readPositive(row.base_health ?? row.baseHealth, row.health)
  };
}

function applyCondition(baseStats, factor) {
  return {
    attack: normalizeStackMergeNumber(baseStats.attack * factor),
    defense: normalizeStackMergeNumber(baseStats.defense * factor),
    health: normalizeStackMergeNumber(baseStats.health * factor)
  };
}

// Refit ne sme preci starost stacka (sa dodatnom istrosenoscu iz rezerve), pa modernizacija
// novog naoruzanja ne stedi buducu istrosenost.
function resolveRefitAfterModernization(stack, date) {
  const currentRefit = Math.max(0, Number(stack.refit_months ?? stack.refitMonths ?? 0) || 0);
  const wearCap = resolveArmyStackAgeMonths(stack, date) + resolveReserveWearMonths(stack);
  return Math.min(currentRefit + MODERNIZATION_REFIT_MONTHS, Math.floor(wearCap));
}

function resolveConditionPercent(currentStats, baseStats) {
  const base = Number(baseStats.attack);
  return base > 0 ? normalizeStackMergeNumber((Number(currentStats.attack) / base) * 100) : 100;
}

export {
  ARMY_WEAR_PROFILE,
  MARKET_OBSOLESCENCE_PROFILE,
  MODERNIZATION_REFIT_MONTHS,
  applyCondition,
  normalizeMonth,
  resolveArmyStackAgeMonths,
  resolveArmyStackCondition,
  resolveArmyStackWearMonths,
  resolveBaseStats,
  resolveConditionFactor,
  resolveConditionPercent,
  resolveElapsedMonths,
  resolveMarketWeaponCondition,
  resolveRefitAfterModernization
};
