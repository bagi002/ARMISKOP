import { resolveStackSplitPlan } from './holdingAggregatedStackActions.js';

function resolveModernizationCost(stack, quantity) {
  const plan = stack.isHoldingAggregated
    ? resolveStackSplitPlan(stack.sourceStacks, quantity)
    : [{ modernizationUnitCost: stack.modernizationUnitCost, quantity }];
  return plan.reduce((total, item) => {
    const unitCost = item.modernizationUnitCost;
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error('Cijena modernizacije nije dostupna. Osvježite prikaz vojske.');
    }
    return total + unitCost * Number(item.quantity);
  }, 0);
}

export { resolveModernizationCost };
