function roundToStep(value, step = 1) {
  const decimals = step < 1 ? Math.max(0, Math.round(-Math.log10(step))) : 0;
  return Number(Number(value).toFixed(decimals));
}

function resolveAverageValue(min, max, step = 1) {
  return roundToStep((min + max) / 2, step);
}

function resolveNormalizedRangeValue(rawValue, range, step = 1) {
  const numericValue = Number(rawValue);

  if (!Number.isFinite(numericValue)) {
    return resolveAverageValue(range.min, range.max, step);
  }

  if (numericValue < range.min) {
    return range.min;
  }

  if (numericValue > range.max) {
    return range.max;
  }

  return roundToStep(numericValue, step);
}

export { resolveAverageValue, resolveNormalizedRangeValue };
