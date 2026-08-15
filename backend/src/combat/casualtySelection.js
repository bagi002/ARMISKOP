import { resolveWeaponQuality } from './combatCategories.js';

function resolveUnitKey(stack) {
  return stack.groupId === null || stack.groupId === undefined ? `engagement-${stack.engagementId}` : stack.groupId;
}

function resolveUnitOrder(stack) {
  return stack.groupId === null || stack.groupId === undefined ? Number.MAX_SAFE_INTEGER : Number(stack.groupId);
}

function createWorkingStacks(stacks) {
  return stacks
    .filter((stack) => Number(stack.quantity) > 0)
    .map((stack, index) => ({
      ...stack,
      workingId: index,
      unitKey: resolveUnitKey(stack),
      unitOrder: resolveUnitOrder(stack),
      quality: resolveWeaponQuality(stack),
      remainingQuantity: Number(stack.quantity),
      lostQuantity: 0
    }));
}

function compareAvailableStacks(left, right) {
  return left.quality - right.quality || left.health - right.health || Number(left.stackId) - Number(right.stackId);
}

function groupStacksByUnit(workingStacks, allowedCategories) {
  const unitsByKey = new Map();

  for (const stack of workingStacks) {
    if (!allowedCategories.has(stack.category)) {
      continue;
    }

    if (!unitsByKey.has(stack.unitKey)) {
      unitsByKey.set(stack.unitKey, { key: stack.unitKey, order: stack.unitOrder, stacks: [] });
    }

    unitsByKey.get(stack.unitKey).stacks.push(stack);
  }

  return [...unitsByKey.values()].sort((left, right) => left.order - right.order);
}

function findCheapestAffordableStack(unit, remainingPoints) {
  let selected = null;

  for (const stack of unit.stacks) {
    if (stack.remainingQuantity <= 0 || stack.health > remainingPoints) {
      continue;
    }

    if (!selected || compareAvailableStacks(stack, selected) < 0) {
      selected = stack;
    }
  }

  return selected;
}

function countUnitAvailability(unit) {
  return unit.stacks.reduce((total, stack) => total + stack.remainingQuantity, 0);
}

function selectTargetUnit(units, remainingPoints, lostByUnit, initialAvailability) {
  let selectedUnit = null;
  let selectedStack = null;
  let selectedRatio = Number.POSITIVE_INFINITY;

  for (const unit of units) {
    const initialCount = initialAvailability.get(unit.key) ?? 0;

    if (initialCount <= 0) {
      continue;
    }

    const candidateStack = findCheapestAffordableStack(unit, remainingPoints);

    if (!candidateStack) {
      continue;
    }

    const ratio = (lostByUnit.get(unit.key) ?? 0) / initialCount;

    if (
      !selectedUnit ||
      ratio < selectedRatio - 1e-9 ||
      (Math.abs(ratio - selectedRatio) <= 1e-9 && compareAvailableStacks(candidateStack, selectedStack) < 0)
    ) {
      selectedUnit = unit;
      selectedStack = candidateStack;
      selectedRatio = ratio;
    }
  }

  return selectedStack ? { unit: selectedUnit, stack: selectedStack } : null;
}

export { countUnitAvailability, createWorkingStacks, groupStacksByUnit, selectTargetUnit };
