function resolveAvailableTargetGroups(groups, stack) {
  if (!stack) {
    return [];
  }

  if (!stack.isHoldingAggregated) {
    const sourceGroupId = Number(stack.groupId);
    return groups.filter((group) => Number(group.id) !== sourceGroupId);
  }

  const sourceGroupIds = new Set((stack.sourceStacks ?? []).map((sourceStack) => Number(sourceStack.groupId)));
  return groups.filter((group) => !sourceGroupIds.has(Number(group.id)));
}

function resolveSendingGroupIds(stack, requestedQuantity) {
  if (!stack) {
    return [];
  }

  if (!stack.isHoldingAggregated) {
    return [Number(stack.groupId)];
  }

  const sendingGroupIds = new Set();
  let remainingQuantity = Number(requestedQuantity);
  const sourceStacks = [...(stack.sourceStacks ?? [])].sort((left, right) => Number(left.id) - Number(right.id));

  for (const sourceStack of sourceStacks) {
    if (remainingQuantity <= 0) {
      break;
    }

    const transferredQuantity = Math.min(Number(sourceStack.quantity ?? 0), remainingQuantity);

    if (transferredQuantity > 0) {
      sendingGroupIds.add(Number(sourceStack.groupId));
      remainingQuantity -= transferredQuantity;
    }
  }

  return [...sendingGroupIds];
}

export { resolveAvailableTargetGroups, resolveSendingGroupIds };
