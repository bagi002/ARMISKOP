function findCategoryLimit(policy, category) {
  return policy?.categoryLimits?.find((limit) => String(limit.category) === String(category)) ?? null;
}

function isCategoryEmbargoed(policy, category) {
  return Boolean(policy?.marketPurchaseBan || policy?.blockedCategories?.includes(category));
}

// Limit je obaveza clanice: kupovina preko praga je dozvoljena, ali aktivira
// sankcije rezolucije na sledecoj proveri, dok embargo kupovinu blokira.
function resolveCategoryUnPurchaseStatus(policy, category, quantity) {
  if (!policy?.isUnMember) {
    return { kind: 'none' };
  }

  if (isCategoryEmbargoed(policy, category)) {
    return { kind: 'embargo', isMarketBan: Boolean(policy.marketPurchaseBan) };
  }

  const limit = findCategoryLimit(policy, category);

  if (!limit) {
    return { kind: 'none' };
  }

  const afterPurchase = Number(limit.currentValue) + Math.max(0, Number(quantity) || 0);

  return {
    kind: 'limit',
    limit,
    afterPurchase,
    willExceed: afterPurchase > Number(limit.threshold)
  };
}

function formatCategoryOptionLabel(option, policy) {
  if (!policy?.isUnMember) {
    return option.label;
  }

  if (isCategoryEmbargoed(policy, option.value)) {
    return `${option.label} - UN embargo`;
  }

  const limit = findCategoryLimit(policy, option.value);
  return limit ? `${option.label} - UN limit ${Number(limit.threshold).toLocaleString('sr-RS')}` : option.label;
}

export { formatCategoryOptionLabel, isCategoryEmbargoed, resolveCategoryUnPurchaseStatus };
