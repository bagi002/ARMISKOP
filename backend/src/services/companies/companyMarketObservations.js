import { all } from '../../config/database.js';
import { parameterMap } from '../../companies/agentParameterCatalog.js';

// Ponasanje trzista prema jednoj firmi u poslednja 4 poteza, ulaz za korekciju parametara (REQ-SW-170, REQ-SW-692).
async function countClosedNegotiations(companyId, fromTurn) {
  const rows = await all(
    `SELECT status, COUNT(*) AS total FROM simulation_procurement_negotiations
     WHERE company_id = ? AND created_turn >= ? AND status IN ('signed', 'cancelled', 'expired', 'rejected') GROUP BY status;`,
    [companyId, fromTurn]
  );
  const byStatus = Object.fromEntries(rows.map((row) => [row.status, Number(row.total)]));
  const signed = byStatus.signed ?? 0;
  const cancelled = byStatus.cancelled ?? 0;
  const expired = byStatus.expired ?? 0;
  const rejected = byStatus.rejected ?? 0;
  const closed = signed + cancelled + expired;
  const rejectEvents = rejected + closed;
  return {
    signed,
    closed,
    rejected,
    offerRejectRate: rejectEvents > 0 ? rejected / rejectEvents : 0
  };
}

function resolveShares(context, products) {
  const categories = [...new Set(products.map((product) => product.category))];
  const total = (key) => categories.reduce((sum, category) => sum + Number(context.market.categories[category]?.[key] ?? 0), 0);
  const own = (key) => products.reduce((sum, product) => sum + Number(product[key] ?? 0), 0);
  return {
    shareNow: total('ordersLast4') > 0 ? own('ordersLast4') / total('ordersLast4') : 0,
    shareBefore: total('ordersPrev4') > 0 ? own('ordersPrev4') / total('ordersPrev4') : 0
  };
}

async function buildMarketObservations(context, company) {
  const turn = context.timeline.turn;
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  const products = context.productViews.filter((product) => product.companyId === company.id && !['archived', 'trial'].includes(product.phase));
  const orders = context.events.filter((event) => event.companyId === company.id && event.eventType === 'order' && event.turn > turn - 4);
  const unitCost = new Map(products.map((product) => [product.id, product.unitCost]));
  const orderValue = orders.reduce((sum, event) => sum + event.value, 0);
  const orderMargin = orders.reduce((sum, event) => sum + event.value - event.quantity * (unitCost.get(event.productId) ?? 0), 0);
  const storage = -(context.ledgerByCompany.get(company.id) ?? [])
    .filter((entry) => entry.entryType === 'storage' && entry.turn > turn - 4).reduce((sum, entry) => sum + entry.total, 0);
  const overstocked = products.filter((product) => product.ordersLast4 === 0
    && product.freeStock > 2 * Math.max(1, product.forecast * parameters.stockTargetTurns));

  return {
    ...(await countClosedNegotiations(company.id, turn - 4)),
    avgMarginRate: orderValue > 0 ? orderMargin / orderValue : 0,
    soldOutShare: products.length > 0 ? products.filter((product) => product.soldOutTurns > 0).length / products.length : 0,
    overstockShare: products.length > 0 ? overstocked.length / products.length : 0,
    holdingCostShare: company.finance.revenue4 > 0 ? storage / company.finance.revenue4 : 0,
    paymentProblems: context.contracts.filter((contract) => contract.companyId === company.id && contract.status === 'paused_payment').length,
    ...resolveShares(context, products)
  };
}

export { buildMarketObservations };
