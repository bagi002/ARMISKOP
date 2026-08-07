import { resolveWeaponPoints } from './marketWeaponMetricsUi';

function resolveAverageValue(min, max) {
  return Math.round((min + max) / 2);
}

function resolveNormalizedRangeValue(rawValue, range) {
  const numericValue = Number(rawValue);

  if (!Number.isFinite(numericValue)) {
    return resolveAverageValue(range.min, range.max);
  }

  if (numericValue < range.min) {
    return range.min;
  }

  if (numericValue > range.max) {
    return range.max;
  }

  return Math.round(numericValue);
}

function resolveAutoMarketWeaponPrice(stats, categoryConfig) {
  const limits = categoryConfig?.limits;

  if (!limits) {
    return 0;
  }

  const normalizedAttack = resolveNormalizedRangeValue(stats.attack, limits.attack);
  const normalizedDefense = resolveNormalizedRangeValue(stats.defense, limits.defense);
  const normalizedHealth = resolveNormalizedRangeValue(stats.health, limits.health);
  const points = resolveWeaponPoints({
    attack: normalizedAttack,
    defense: normalizedDefense,
    health: normalizedHealth
  });
  const targetPricePerPoint = Number(categoryConfig?.pricePerPoint?.target);
  const safeTargetPricePerPoint = Number.isFinite(targetPricePerPoint) && targetPricePerPoint > 0 ? targetPricePerPoint : 95;
  const rawPrice = points * safeTargetPricePerPoint;
  const roundedPrice = Math.round(rawPrice / 100) * 100;

  return resolveNormalizedRangeValue(roundedPrice, limits.price);
}

export { resolveAutoMarketWeaponPrice, resolveAverageValue, resolveNormalizedRangeValue };
