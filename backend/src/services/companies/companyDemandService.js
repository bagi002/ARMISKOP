import { planProductionSchedule } from '../../companies/leadTimePolicy.js';
import { recordDemandSignal } from '../../repositories/simulationCompanyDemandRepository.js';
import { buildFreeTimeline } from './procurementComposeService.js';

async function recordOfferDemand({ context, company, product, buyer, quantity, desired, negotiationId, offerVersion }) {
  // Zabranjeni kupac nije dostupno trziste za ovu firmu.
  if (buyer.marketBan || buyer.blockedCategories.includes(product.category) || !product.available) return;
  const stockShortfall = Math.max(0, quantity - product.freeStock);
  const desiredTurn = desired?.deliveryByTurn ?? null;
  let deadlineShortfall = 0;
  if (desiredTurn != null && stockShortfall > 0) {
    const { free } = buildFreeTimeline(context, company, product);
    const plan = product.canProduce ? planProductionSchedule({
      freeTimeline: free, workPoints: product.workPoints, quantity: stockShortfall,
      needsSetup: product.needsSetup, currentTurn: context.timeline.turn
    }) : { schedule: [] };
    const early = plan.schedule.filter((batch) => batch.turn <= desiredTurn).reduce((sum, batch) => sum + batch.quantity, 0);
    deadlineShortfall = Math.max(0, stockShortfall - early);
  }
  await recordDemandSignal({ negotiationId, offerVersion, simulationId: context.simulationId,
    companyId: company.id, productId: product.id, stateId: buyer.id, turn: context.timeline.turn,
    quantity, stockShortfall, deadlineShortfall, desiredTurn });
}

export { recordOfferDemand };
