import { buildCapacityTimeline, subtractCommittedWork } from '../../companies/leadTimePolicy.js';
import { resolveWorkPoints } from '../../companies/productDesignPolicy.js';

// Slobodan kapacitet firme u kategoriji (REQ-SW-160, REQ-SW-235, REQ-SW-1486): linije umanjene za ugovore,
// zadrzane pregovore i ugovore cija je serija jos u razvoju.
// Nalozi za poseban model nastaju tek po zavrsetku razvoja, ali kapacitet od tog poteza vec pripada ugovoru.
function buildDevelopmentOrders(context, productsById) {
  return (context.contracts ?? []).filter((contract) => productsById.get(contract.productId)?.phase === 'development')
    .flatMap((contract) => contract.batches.filter((batch) => batch.status === 'pending').map((batch) => ({
      companyId: contract.companyId, productId: contract.productId, contractBatchId: batch.id, remaining: batch.quantity, carriedWork: 0,
      dueTurn: batch.dueTurn, startOffset: Math.max(0, Number(contract.terms?.developmentReadyTurn ?? 0) - context.timeline.turn)
    })));
}

function buildCommittedOrders(context, productsById) {
  return [...context.orders, ...(context.negotiationHolds?.holdOrders ?? []), ...buildDevelopmentOrders(context, productsById)];
}

function buildCommittedWork(orders, productsById, companyId, category) {
  return orders
    .filter((order) => order.companyId === companyId && (order.contractBatchId || order.negotiationId) && productsById.get(order.productId)?.category === category)
    .map((order) => {
      const workPoints = resolveWorkPoints(productsById.get(order.productId));
      return { dueTurn: order.dueTurn, startOffset: order.startOffset, remainingWork: Math.max(0, order.remaining * workPoints - order.carriedWork) };
    });
}

function buildFreeTimeline({ lines, committedOrders, productsById, companyId, category, turn }) {
  return subtractCommittedWork(buildCapacityTimeline(lines, turn), buildCommittedWork(committedOrders, productsById, companyId, category));
}

function listCategoryLines(context, companyId, category) {
  return context.lines.filter((line) => line.companyId === companyId && line.category === category && line.state !== 'sold');
}

function resolveCompanyFreeTimeline(context, companyId, category) {
  const productsById = new Map(context.products.map((product) => [product.id, product]));
  return buildFreeTimeline({
    lines: listCategoryLines(context, companyId, category), committedOrders: buildCommittedOrders(context, productsById), productsById,
    companyId, category, turn: context.timeline.turn
  });
}

export { buildCommittedOrders, buildFreeTimeline, listCategoryLines, resolveCompanyFreeTimeline };
