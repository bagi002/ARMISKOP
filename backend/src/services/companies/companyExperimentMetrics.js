import { all } from '../../config/database.js';

// Metrike za eksperimente politike (REQ-SW-170): racuna ih kod iz ledger-a, dogadjaja i pregovora.
async function countRecentNegotiations(companyId, fromTurn) {
  const [row] = await all(
    "SELECT COUNT(*) AS total FROM simulation_procurement_negotiations WHERE company_id = ? AND created_turn >= ? AND origin = 'gm';",
    [companyId, fromTurn]
  );
  return Number(row?.total ?? 0);
}

function sumLedgerType(context, companyId, type, fromTurn) {
  return (context.ledgerByCompany.get(companyId) ?? [])
    .filter((entry) => entry.entryType === type && entry.turn >= fromTurn)
    .reduce((sum, entry) => sum + entry.total, 0);
}

async function resolveExperimentMetrics(context, company) {
  const fromTurn = context.timeline.turn - 3;
  const products = context.productViews.filter((product) => product.companyId === company.id);
  const orders = context.events.filter((event) => event.companyId === company.id && event.eventType === 'order' && event.turn >= fromTurn);
  const deliveries = context.events.filter((event) => event.companyId === company.id && event.eventType === 'delivery' && event.turn >= fromTurn);
  const unitCostById = new Map(products.map((product) => [product.id, product.unitCost]));

  return {
    holdingCost4: -sumLedgerType(context, company.id, 'storage', fromTurn),
    lostSalesMargin4: products.filter((product) => product.soldOutTurns > 0)
      .reduce((sum, product) => sum + product.forecast * Math.max(0, product.price - product.unitCost) * Math.min(4, product.soldOutTurns), 0),
    unitsSold4: deliveries.reduce((sum, event) => sum + event.quantity, 0),
    contractMargin4: orders.reduce((sum, event) => sum + event.value - event.quantity * (unitCostById.get(event.productId) ?? 0), 0),
    negotiations4: await countRecentNegotiations(company.id, fromTurn),
    goalScore: company.goalScore,
    onTimeRate: company.finance.metrics.onTimeRate,
    gmInterventions: -sumLedgerType(context, company.id, 'gm_adjustment', fromTurn) !== 0
  };
}

export { resolveExperimentMetrics };
