function clampNumber(value, min, max) {
  if (value < min) {
    return min;
  }

  if (value > max) {
    return max;
  }

  return value;
}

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

function resolveRangeScore(rawValue, range) {
  const numericValue = Number(rawValue);

  if (!Number.isFinite(numericValue)) {
    return 0.5;
  }

  if (range.max <= range.min) {
    return 1;
  }

  return clampNumber((numericValue - range.min) / (range.max - range.min), 0, 1);
}

function resolveAutoMarketWeaponPrice(stats, limits) {
  if (!limits) {
    return 0;
  }

  const attackScore = resolveRangeScore(stats.attack, limits.attack);
  const defenseScore = resolveRangeScore(stats.defense, limits.defense);
  const healthScore = resolveRangeScore(stats.health, limits.health);
  const averageScore = (attackScore + defenseScore + healthScore) / 3;
  const rawPrice = limits.price.min + averageScore * (limits.price.max - limits.price.min);
  const roundedPrice = Math.round(rawPrice / 100) * 100;

  return resolveNormalizedRangeValue(roundedPrice, limits.price);
}

export { resolveAutoMarketWeaponPrice, resolveAverageValue, resolveNormalizedRangeValue };
