function resolveAggregationPart(value) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value);
}

function resolveFiniteNumber(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return numericValue;
}

const STACK_COMPARISON_DECIMAL_PLACES = 9;

function resolveComparableStackNumber(value) {
  return resolveFiniteNumber(value).toFixed(STACK_COMPARISON_DECIMAL_PLACES);
}

function resolveHoldingStackAggregationKey(stack) {
  return [
    resolveAggregationPart(stack.name),
    resolveAggregationPart(stack.category),
    resolveComparableStackNumber(stack.attack),
    resolveComparableStackNumber(stack.defense),
    resolveComparableStackNumber(stack.health),
    resolveAggregationPart(stack.purchaseYear),
    resolveAggregationPart(stack.modernizationLevel)
  ].join('::');
}

function buildHoldingDisplayStack(bucket, key) {
  const sourceGroupCount = bucket.sourceGroupIds.size;
  const isHoldingAggregated = bucket.sourceStacks.length > 1 || sourceGroupCount > 1;
  const representativeStack = bucket.sourceStacks[0];
  const representativeAttack = resolveFiniteNumber(representativeStack.attack);
  const representativeDefense = resolveFiniteNumber(representativeStack.defense);
  const representativeHealth = resolveFiniteNumber(representativeStack.health);
  const representativeUnitPoints =
    resolveFiniteNumber(representativeStack.unitPoints) || (representativeAttack + representativeDefense + representativeHealth) / 3;
  const representativeTotalPoints =
    resolveFiniteNumber(representativeStack.totalPoints) ||
    representativeUnitPoints * resolveFiniteNumber(representativeStack.quantity);
  const normalizedRepresentativeStack = {
    ...representativeStack,
    attack: representativeAttack,
    defense: representativeDefense,
    health: representativeHealth,
    unitPoints: representativeUnitPoints,
    totalPoints: representativeTotalPoints
  };
  const normalizedSourceStacks = bucket.sourceStacks.map((stack) => ({
    id: Number(stack.id),
    groupId: Number(stack.groupId),
    quantity: Number(stack.quantity ?? 0),
    price: Number(stack.price ?? 0)
  }));

  if (!isHoldingAggregated) {
    return {
      ...normalizedRepresentativeStack,
      actionStack: normalizedRepresentativeStack,
      isHoldingAggregated: false,
      sourceGroupCount: 1,
      sourceStacks: normalizedSourceStacks
    };
  }

  const aggregatedTotalPoints = bucket.sourceStacks.reduce((sum, stack) => {
    const stackTotalPoints = resolveFiniteNumber(stack.totalPoints);

    if (stackTotalPoints > 0) {
      return sum + stackTotalPoints;
    }

    const stackQuantity = resolveFiniteNumber(stack.quantity);
    const stackUnitPoints = resolveFiniteNumber(stack.unitPoints);
    return sum + stackUnitPoints * stackQuantity;
  }, 0);

  return {
    id: `stack-aggregate-${key}`,
    name: normalizedRepresentativeStack.name,
    category: normalizedRepresentativeStack.category,
    categoryLabel: normalizedRepresentativeStack.categoryLabel,
    quantity: bucket.quantity,
    attack: normalizedRepresentativeStack.attack,
    defense: normalizedRepresentativeStack.defense,
    health: normalizedRepresentativeStack.health,
    price: normalizedRepresentativeStack.price,
    purchaseYear: normalizedRepresentativeStack.purchaseYear,
    modernizationLevel: normalizedRepresentativeStack.modernizationLevel,
    unitPoints: normalizedRepresentativeStack.unitPoints,
    totalPoints: aggregatedTotalPoints || normalizedRepresentativeStack.unitPoints * bucket.quantity,
    groupId: normalizedRepresentativeStack.groupId,
    actionStack: null,
    isHoldingAggregated: true,
    sourceGroupCount,
    sourceStacks: normalizedSourceStacks
  };
}

function resolveAggregatedDetailStacks(stacks) {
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

export { resolveAggregatedDetailStacks, resolveComparableStackNumber, resolveHoldingStackAggregationKey };
