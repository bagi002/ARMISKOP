function resolveAggregatedPurchaseYearLabel(sourceStacks) {
  const years = sourceStacks
    .map((stack) => stack.purchaseYear)
    .filter((year) => year !== undefined && year !== null && year !== '')
    .map(Number)
    .filter((year) => Number.isFinite(year));

  if (years.length === 0) {
    return null;
  }

  const earliestYear = Math.min(...years);
  const latestYear = Math.max(...years);
  return earliestYear === latestYear ? String(earliestYear) : `${earliestYear}-${latestYear}`;
}

// Stanje zbirnog reda je prosek stanja izvornih stackova ponderisan kolicinom.
function resolveAggregatedConditionPercent(sourceStacks) {
  let weightedSum = 0;
  let totalQuantity = 0;

  for (const stack of sourceStacks) {
    const condition = Number(stack.conditionPercent);
    const quantity = Number(stack.quantity ?? 0);

    if (!Number.isFinite(condition) || condition <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      continue;
    }

    weightedSum += condition * quantity;
    totalQuantity += quantity;
  }

  return totalQuantity > 0 ? weightedSum / totalQuantity : null;
}

export { resolveAggregatedConditionPercent, resolveAggregatedPurchaseYearLabel };
