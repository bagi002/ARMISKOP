import { resolveReplenishment } from '../../companies/productionPlanPolicy.js';
import { replanStockOrder, trimStartedStockOrders } from '../../repositories/simulationCompanyAssetRepository.js';

const HALTED_STATUSES = new Set(['paused', 'stopped', 'on_order']);

// Nalozi za zalihu posle odluke o statusu (REQ-SW-187, REQ-SW-223):
// probni nalog novog proizvoda se ne dira, a zapoceti nalozi se skracuju kada zaliha vise nije potrebna.
async function planStockOrders(context, company, product, { phase, productionStatus, target, profitable, startedStock }) {
  if (phase === 'trial') return 0;
  const halted = company.status === 'crisis' || !profitable || HALTED_STATUSES.has(productionStatus);
  const needed = halted ? 0 : Math.max(0, Number(target || 0) - Number(product.freeStock || 0));
  if (startedStock > needed) await trimStartedStockOrders(product.id, needed);
  const replenish = halted ? 0
    : resolveReplenishment({ productionStatus, freeStock: product.freeStock, pendingStockUnits: Math.min(startedStock, needed), target, profitable });
  await replanStockOrder({
    simulationId: context.simulationId, companyId: company.id, productId: product.id, quantity: replenish, unitCost: product.unitCost, turn: context.timeline.turn
  });
  return replenish;
}

// Godisnji plan: narudzbine poslednja 4 poteza i iskoriscenost aktivnog kapaciteta tim narudzbinama.
function resolveAnnualPlanInput(product) {
  const ordersLast4 = Math.max(0, Number(product.ordersLast4 || 0));
  const unitsPerTurn = Number(product.unitsPerTurn || 0);
  return { yearlyOrders: ordersLast4, utilization: unitsPerTurn > 0 ? Math.min(1, ordersLast4 / 4 / unitsPerTurn) : 0 };
}

export { planStockOrders, resolveAnnualPlanInput };
