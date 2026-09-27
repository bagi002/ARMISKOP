// Vise rezolucija moze ograniciti istu kategoriju; obavezujuci je najstroziji
// (najmanji) prag, a sve rezolucije ostaju vidljive radi objasnjenja.
function buildCategoryLimits(limits) {
  const limitsByCategory = new Map();

  for (const limit of limits) {
    if (limit.limitType !== 'category_quantity_limit' || !limit.category) {
      continue;
    }

    const entry = limitsByCategory.get(limit.category) ?? {
      category: limit.category,
      threshold: limit.threshold,
      currentValue: limit.currentValue,
      resolutions: []
    };

    entry.threshold = Math.min(entry.threshold, limit.threshold);
    entry.resolutions.push({
      resolutionId: limit.resolutionId,
      resolutionNumber: limit.resolutionNumber,
      resolutionTitle: limit.resolutionTitle,
      threshold: limit.threshold
    });
    limitsByCategory.set(limit.category, entry);
  }

  return [...limitsByCategory.values()].map((entry) => ({
    ...entry,
    remaining: Math.max(0, entry.threshold - entry.currentValue),
    isViolated: entry.currentValue > entry.threshold
  }));
}

function buildUnPurchasePolicy({ isUnMember, policy, limits }) {
  return {
    isUnMember: Boolean(isUnMember),
    marketPurchaseBan: Boolean(policy.marketPurchaseBan),
    blockedCategories: [...policy.blockedCategories],
    categoryLimits: buildCategoryLimits(limits)
  };
}

export { buildUnPurchasePolicy };
