import {
  MARKET_BOT_MAX_AGE_MONTHS,
  MARKET_BOT_SOFT_MAX_PER_CATEGORY
} from './simulationMarketBotPolicy.js';

const MARKET_BOT_PROTECTED_SOLD_COPIES = 1;
const MARKET_BOT_COMPETITIVE_VALUE_RATIO = 0.95;

function resolveMarketWeaponAgeMonths(weapon, year, month) {
  return (year - Number(weapon.listedYear)) * 12 + (month - Number(weapon.listedMonth ?? 1));
}

function isStaleRetirementCandidate(weapon, year, month) {
  return Number(weapon.soldCopies ?? 0) === 0
    && resolveMarketWeaponAgeMonths(weapon, year, month) > MARKET_BOT_MAX_AGE_MONTHS;
}

function resolveWeaponPointsValue(weapon) {
  const attack = Number(weapon.attack ?? 0);
  const defense = Number(weapon.defense ?? 0);
  const health = Number(weapon.health ?? 0);

  return (attack + defense + health) / 3;
}

function resolveValuePerPrice(weapon) {
  const price = Number(weapon.price ?? 0);

  if (!Number.isFinite(price) || price <= 0) {
    return 0;
  }

  return resolveWeaponPointsValue(weapon) / price;
}

function resolveCategoryBenchmark(categoryWeapons) {
  const valueRatios = categoryWeapons.map((weapon) => resolveValuePerPrice(weapon)).filter((ratio) => ratio > 0);
  const soldCopies = categoryWeapons.map((weapon) => Number(weapon.soldCopies ?? 0));

  return {
    bestValueRatio: valueRatios.length > 0 ? Math.max(...valueRatios) : 0,
    bestSoldCopies: soldCopies.length > 0 ? Math.max(...soldCopies) : 0
  };
}

function isCompetitiveWeapon(weapon, benchmark) {
  if (benchmark.bestValueRatio <= 0) {
    return true;
  }

  return resolveValuePerPrice(weapon) >= benchmark.bestValueRatio * MARKET_BOT_COMPETITIVE_VALUE_RATIO;
}

function isProtectedWeapon(weapon, benchmark) {
  if (Number(weapon.soldCopies ?? 0) >= MARKET_BOT_PROTECTED_SOLD_COPIES) {
    return true;
  }

  return isCompetitiveWeapon(weapon, benchmark);
}

function resolveWithdrawalScore(weapon, benchmark, context) {
  const ageMonths = (context.year - Number(weapon.listedYear ?? context.year)) * 12
    + (context.month - Number(weapon.listedMonth ?? 1));
  const salesPenalty = Number(weapon.soldCopies ?? 0) * 25;
  const valuePenalty = benchmark.bestValueRatio > 0
    ? (resolveValuePerPrice(weapon) / benchmark.bestValueRatio) * 40
    : 0;

  return ageMonths / 12 - salesPenalty - valuePenalty;
}

function selectWeakestBotWeapon(categoryWeapons, context, options = {}) {
  const { candidatePredicate = () => true } = options;
  const benchmark = resolveCategoryBenchmark(categoryWeapons);
  const candidates = categoryWeapons
    .filter((weapon) => weapon.listingSource?.startsWith('ai_bot') && candidatePredicate(weapon))
    .sort(
      (left, right) =>
        resolveWithdrawalScore(right, benchmark, context) - resolveWithdrawalScore(left, benchmark, context)
    );

  return candidates.find((weapon) => !isProtectedWeapon(weapon, benchmark)) ?? null;
}

function selectStaleBotWeapon(categoryWeapons, context) {
  if (categoryWeapons.length < MARKET_BOT_SOFT_MAX_PER_CATEGORY) {
    return null;
  }

  return selectWeakestBotWeapon(categoryWeapons, context, {
    candidatePredicate: (weapon) => isStaleRetirementCandidate(weapon, context.year, context.month)
  });
}

export {
  isCompetitiveWeapon,
  isProtectedWeapon,
  isStaleRetirementCandidate,
  resolveCategoryBenchmark,
  resolveMarketWeaponAgeMonths,
  resolveValuePerPrice,
  resolveWeaponPointsValue,
  selectStaleBotWeapon,
  selectWeakestBotWeapon
};
