function resolveAggregationPart(value) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value);
}

function resolveHoldingStackAggregationKey(stack) {
  return [
    resolveAggregationPart(stack.name),
    resolveAggregationPart(stack.category),
    resolveAggregationPart(stack.attack),
    resolveAggregationPart(stack.defense),
    resolveAggregationPart(stack.health),
    resolveAggregationPart(stack.purchaseYear),
    resolveAggregationPart(stack.modernizationLevel)
  ].join('::');
}

function buildHoldingDisplayStack(bucket, key) {
  const sourceGroupCount = bucket.sourceGroupIds.size;
  const isHoldingAggregated = bucket.sourceStacks.length > 1 || sourceGroupCount > 1;
  const representativeStack = bucket.sourceStacks[0];
  const normalizedSourceStacks = bucket.sourceStacks.map((stack) => ({
    id: Number(stack.id),
    groupId: Number(stack.groupId),
    quantity: Number(stack.quantity ?? 0),
    price: Number(stack.price ?? 0)
  }));

  if (!isHoldingAggregated) {
    return {
      ...representativeStack,
      actionStack: representativeStack,
      isHoldingAggregated: false,
      sourceGroupCount: 1,
      sourceStacks: normalizedSourceStacks
    };
  }

  return {
    id: `holding-aggregate-${key}`,
    name: representativeStack.name,
    category: representativeStack.category,
    categoryLabel: representativeStack.categoryLabel,
    quantity: bucket.quantity,
    attack: representativeStack.attack,
    defense: representativeStack.defense,
    health: representativeStack.health,
    price: representativeStack.price,
    purchaseYear: representativeStack.purchaseYear,
    modernizationLevel: representativeStack.modernizationLevel,
    groupId: representativeStack.groupId,
    actionStack: null,
    isHoldingAggregated: true,
    sourceGroupCount,
    sourceStacks: normalizedSourceStacks
  };
}

function resolveHoldingDetailStacks(stacks) {
  const bucketsByKey = new Map();

  for (const stack of stacks) {
    const key = resolveHoldingStackAggregationKey(stack);

    if (!bucketsByKey.has(key)) {
      bucketsByKey.set(key, {
        quantity: 0,
        sourceStacks: [],
        sourceGroupIds: new Set()
      });
    }

    const bucket = bucketsByKey.get(key);
    bucket.quantity += Number(stack.quantity ?? 0);
    bucket.sourceStacks.push(stack);
    bucket.sourceGroupIds.add(Number(stack.groupId));
  }

  return [...bucketsByKey.entries()].map(([key, bucket]) => buildHoldingDisplayStack(bucket, key));
}

export { resolveHoldingDetailStacks };
