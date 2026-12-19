function isAggregatedStack(stack) {
  return Boolean(stack?.isHoldingAggregated) && Array.isArray(stack?.sourceStacks) && stack.sourceStacks.length > 0;
}

function normalizeSourceStacks(sourceStacks) {
  if (!Array.isArray(sourceStacks)) {
    return [];
  }

  return sourceStacks
    .map((stack) => ({
      id: Number(stack.id),
      groupId: Number(stack.groupId),
      quantity: Number(stack.quantity ?? 0),
      unitPrice: Number(stack.price ?? 0),
      modernizationUnitCost: stack.modernizationUnitCost
    }))
    .filter(
      (stack) =>
        Number.isInteger(stack.id) &&
        stack.id > 0 &&
        Number.isInteger(stack.quantity) &&
        stack.quantity > 0
    )
    .sort((left, right) => left.id - right.id);
}

function resolveStackSplitPlan(sourceStacks, requestedQuantity, excludedGroupIds = new Set()) {
  const normalizedQuantity = Number(requestedQuantity);

  if (!Number.isInteger(normalizedQuantity) || normalizedQuantity <= 0) {
    throw new Error('Količina mora biti pozitivan cio broj.');
  }

  const normalizedSources = normalizeSourceStacks(sourceStacks);
  const plan = [];
  let remaining = normalizedQuantity;

  for (const sourceStack of normalizedSources) {
    if (excludedGroupIds.has(Number(sourceStack.groupId))) {
      continue;
    }

    const takeQuantity = Math.min(Number(sourceStack.quantity), remaining);

    if (takeQuantity <= 0) {
      continue;
    }

    plan.push({
      stackId: Number(sourceStack.id),
      quantity: takeQuantity,
      unitPrice: Number(sourceStack.unitPrice),
      modernizationUnitCost: sourceStack.modernizationUnitCost
    });
    remaining -= takeQuantity;

    if (remaining <= 0) {
      break;
    }
  }

  if (remaining > 0 || plan.length === 0) {
    throw new Error('Traženi iznos nije moguće izvršiti iz izabranog objedinjenog reda naoružanja.');
  }

  return plan;
}

function createHoldingDistributionAllocator(holdingDistribution) {
  if (!Array.isArray(holdingDistribution) || holdingDistribution.length === 0) {
    return () => undefined;
  }

  const remainingDistribution = holdingDistribution
    .map((item) => ({
      groupId: Number(item.groupId),
      quantity: Number(item.quantity)
    }))
    .filter((item) => Number.isInteger(item.groupId) && item.groupId > 0 && Number.isInteger(item.quantity) && item.quantity > 0);

  return (requiredQuantity) => {
    const normalizedRequiredQuantity = Number(requiredQuantity);

    if (!Number.isInteger(normalizedRequiredQuantity) || normalizedRequiredQuantity <= 0) {
      throw new Error('Količina mora biti pozitivan cio broj.');
    }

    const chunkDistribution = [];
    let remainingQuantity = normalizedRequiredQuantity;

    for (const item of remainingDistribution) {
      if (remainingQuantity <= 0) {
        break;
      }

      const takeQuantity = Math.min(item.quantity, remainingQuantity);

      if (takeQuantity <= 0) {
        continue;
      }

      chunkDistribution.push({
        groupId: item.groupId,
        quantity: takeQuantity
      });

      item.quantity -= takeQuantity;
      remainingQuantity -= takeQuantity;
    }

    if (remainingQuantity > 0) {
      throw new Error('Ručna raspodjela ne pokriva traženu količinu transfera.');
    }

    return chunkDistribution;
  };
}

export { createHoldingDistributionAllocator, isAggregatedStack, resolveStackSplitPlan };
