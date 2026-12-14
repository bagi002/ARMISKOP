import { AIR_CATEGORIES, resolveAirPointRoom } from './branchBalancePolicy.js';
import { pricePerPoint } from './generalProcurementPlanner.js';

// Modernizacija (REQ-SW-397): stekovi ciji je poen jeftiniji od novog; RV i PVO samo do odnosa 3:1 (REQ-SW-765).
function planModernize(army, params) {
  let budget = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const candidates = army.stacks.map((stack) => {
    const offerPpp = pricePerPoint(army.offers[stack.category]);
    if (!stack.quote || stack.quote.pointsGain <= 0 || offerPpp === null || stack.inTransit) return null;
    const ppp = stack.quote.unitCost / stack.quote.pointsGain;
    return ppp <= params.priceFactor * offerPpp ? { stack, ppp, ratio: ppp / offerPpp } : null;
  }).filter(Boolean).sort((left, right) => left.ratio - right.ratio);
  const actions = [];
  const skipped = [];
  let unaffordable = 0;
  let airRoom = resolveAirPointRoom(army.branchPoints);
  for (const { stack, ratio } of candidates) {
    const isAir = AIR_CATEGORIES.includes(stack.category);
    const airLimit = isAir ? Math.floor(airRoom / stack.quote.pointsGain) : Infinity;
    if (airLimit <= 0) continue;
    const quantity = Math.min(stack.quantity, airLimit, Math.floor(budget / stack.quote.unitCost));
    if (quantity <= 0) {
      unaffordable += 1;
      continue;
    }
    const cost = quantity * stack.quote.unitCost;
    budget -= cost;
    if (isAir) airRoom -= quantity * stack.quote.pointsGain;
    actions.push({
      stackId: stack.id, quantity, cost, name: stack.name, level: stack.modernizationLevel,
      reason: `${stack.name} x${quantity}: cijena po poenu ${Math.round(ratio * 100)}% novog`
    });
  }
  if (unaffordable > 0) skipped.push(`${unaffordable} isplativih modernizacija ceka budzet (raspolozivo ${Math.round(Math.max(0, army.spendable))})`);
  return { actions, skipped };
}

export { planModernize };
