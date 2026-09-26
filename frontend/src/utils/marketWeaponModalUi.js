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

export { resolveAverageValue, resolveNormalizedRangeValue };
