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
      lostQuantity: 0,
      lostHealth: 0
    }));
}

export { createWorkingStacks };
