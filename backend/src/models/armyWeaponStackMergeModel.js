const STACK_MERGE_DECIMAL_PLACES = 8;

function normalizeStackMergeNumber(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return Number(numericValue.toFixed(STACK_MERGE_DECIMAL_PLACES));
}

function resolveStackMergeIdentityKey(stack) {
  return [
    Number(stack.simulation_id),
    Number(stack.army_id),
    Number(stack.group_id),
    Number(stack.market_weapon_id ?? 0),
    String(stack.name ?? ''),
    String(stack.category ?? ''),
    normalizeStackMergeNumber(stack.attack).toFixed(STACK_MERGE_DECIMAL_PLACES),
    normalizeStackMergeNumber(stack.defense).toFixed(STACK_MERGE_DECIMAL_PLACES),
    normalizeStackMergeNumber(stack.health).toFixed(STACK_MERGE_DECIMAL_PLACES),
    normalizeStackMergeNumber(stack.price).toFixed(STACK_MERGE_DECIMAL_PLACES),
    Number(stack.purchase_year ?? 0),
    Number(stack.purchase_month ?? 0),
    Number(stack.refit_months ?? 0),
    normalizeStackMergeNumber(stack.reserve_wear_months ?? 0).toFixed(STACK_MERGE_DECIMAL_PLACES),
    String(stack.transit_kind ?? ''),
    Number(stack.transit_ready_turn ?? 0),
    Number(stack.modernization_level ?? 0)
  ].join('::');
}

function resolveDuplicateStackMergePlan(stackRows) {
  const bucketsByKey = new Map();

  for (const stackRow of [...stackRows].sort((left, right) => Number(left.id) - Number(right.id))) {
    const key = resolveStackMergeIdentityKey(stackRow);
    const bucket = bucketsByKey.get(key) ?? [];
    bucket.push(stackRow);
    bucketsByKey.set(key, bucket);
  }

  return [...bucketsByKey.values()]
    .filter((bucket) => bucket.length > 1)
    .map((bucket) => ({
      keeperId: Number(bucket[0].id),
      duplicateIds: bucket.slice(1).map((stack) => Number(stack.id)),
      quantity: bucket.reduce((sum, stack) => sum + Number(stack.quantity ?? 0), 0),
      attack: normalizeStackMergeNumber(bucket[0].attack),
      defense: normalizeStackMergeNumber(bucket[0].defense),
      health: normalizeStackMergeNumber(bucket[0].health),
      price: normalizeStackMergeNumber(bucket[0].price)
    }));
}

export {
  STACK_MERGE_DECIMAL_PLACES,
  normalizeStackMergeNumber,
  resolveDuplicateStackMergePlan,
  resolveStackMergeIdentityKey
};
