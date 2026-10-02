import { COMPANY_CATEGORIES } from '../../companies/companyConstants.js';
import { resolveHhi } from '../../companies/portfolioPolicy.js';

// Javni presek trzista po kategoriji (REQ-SW-168): prodaja, udeli, HHI, prosecna korekcija, novi proizvodi.
function sumEvents(events, predicate) {
  return events.filter(predicate).reduce((totals, event) => ({ units: totals.units + event.quantity, value: totals.value + event.value }), { units: 0, value: 0 });
}

function buildCategoryStats(category, context) {
  const turn = context.timeline.turn;
  const orders = context.events.filter((event) => event.eventType === 'order' && event.category === category);
  const last4 = sumEvents(orders, (event) => event.turn > turn - 4);
  const prev4 = sumEvents(orders, (event) => event.turn <= turn - 4 && event.turn > turn - 8);
  const byCompany = new Map();
  orders.filter((event) => event.turn > turn - 8).forEach((event) => byCompany.set(event.companyId, (byCompany.get(event.companyId) ?? 0) + event.quantity));
  const total8 = [...byCompany.values()].reduce((sum, value) => sum + value, 0);
  const shares = Object.fromEntries([...byCompany.entries()].map(([companyId, units]) => [companyId, total8 > 0 ? units / total8 : 0]));
  const offers = context.productViews.filter((product) => product.category === category && product.available);
  const averageAdjustment = offers.length > 0 ? offers.reduce((sum, product) => sum + product.marketAdjustment, 0) / offers.length : 0;

  return {
    category,
    ordersLast4: last4.units,
    valueLast4: last4.value,
    ordersPrev4: prev4.units,
    growth: prev4.units > 0 ? last4.units / prev4.units - 1 : (last4.units > 0 ? 0.5 : 0),
    shares,
    hhi: total8 > 0 ? resolveHhi(Object.values(shares)) : 1,
    averageAdjustment,
    offersCount: offers.length,
    companies: new Set(offers.map((product) => product.companyId)).size
  };
}

function buildMarketStats(context, signals) {
  const categories = Object.fromEntries(COMPANY_CATEGORIES.map((category) => [category, buildCategoryStats(category, context)]));
  const totalValue = Object.values(categories).reduce((sum, stats) => sum + stats.valueLast4, 0);
  Object.values(categories).forEach((stats) => {
    stats.sizeShare = totalValue > 0 ? stats.valueLast4 / totalValue : 1 / COMPANY_CATEGORIES.length;
    stats.signal = signals.war;
    stats.closedShare = signals.closedShare[stats.category] ?? 0;
  });

  const companyShares = new Map();
  const newProductShare = new Map();
  for (const company of context.companies) {
    const shares = Object.values(categories).map((stats) => stats.shares[company.id]).filter((share) => share !== undefined);
    companyShares.set(company.id, shares.length > 0 ? shares.reduce((sum, share) => sum + share, 0) / shares.length : 0);
    const sales = context.events.filter((event) => event.eventType === 'order' && event.companyId === company.id && event.turn > context.timeline.turn - 4);
    const young = sales.filter((event) => {
      const product = context.productViews.find((entry) => entry.id === event.productId);
      return product && product.ageTurns < 8;
    });
    const total = sales.reduce((sum, event) => sum + event.value, 0);
    newProductShare.set(company.id, total > 0 ? young.reduce((sum, event) => sum + event.value, 0) / total : 0);
  }

  return { categories, companyShares, newProductShare, signals };
}

export { buildMarketStats };
