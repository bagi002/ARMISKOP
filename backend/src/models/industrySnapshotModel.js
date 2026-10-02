import { COMPANY_CATEGORIES } from '../companies/companyConstants.js';

// Stanje industrije na kraju poteza iz snimka industrije (REQ-SW-182).
function average(values) {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

// Proizvodi iste firme i kategorije dele linije, pa je kapacitet kategorije najveci ucinak medju njima.
function resolveCapacityUnits(products) {
  const byCompanyCategory = new Map();
  products.filter((product) => product.canProduce).forEach((product) => {
    const key = `${product.companyId}:${product.category}`;
    byCompanyCategory.set(key, Math.max(byCompanyCategory.get(key) ?? 0, Number(product.unitsPerTurn ?? 0)));
  });
  return [...byCompanyCategory.values()].reduce((sum, value) => sum + value, 0);
}

function sumBy(items, readValue) {
  return items.reduce((sum, item) => sum + Number(readValue(item) ?? 0), 0);
}

function buildCompanySnapshots(context) {
  return context.companies.map((company) => {
    const products = context.productViews.filter((product) => product.companyId === company.id && product.phase !== 'archived');
    const lots = context.lots.filter((lot) => lot.companyId === company.id);
    return {
      companyId: company.id,
      cash: Number(company.cash ?? 0),
      creditDrawn: Number(company.creditDrawn ?? 0),
      stockUnits: sumBy(lots, (lot) => lot.quantityFree + lot.quantityReserved),
      stockValue: sumBy(lots, (lot) => (lot.quantityFree + lot.quantityReserved) * lot.unitCost),
      backlogUnits: sumBy(products, (product) => product.backlogUnits),
      capacityUnits: resolveCapacityUnits(products),
      productCount: products.length,
      openContracts: context.contracts.filter((contract) => contract.companyId === company.id).length,
      onTimeRate: Number(company.finance?.metrics?.onTimeRate ?? 1),
      goalScore: Number(company.goalScore ?? 0)
    };
  });
}

function buildMarketSnapshots(context) {
  return COMPANY_CATEGORIES.map((category) => {
    const products = context.productViews.filter((product) => product.category === category && product.phase !== 'archived');
    const offers = products.filter((product) => product.available);
    const prices = offers.map((product) => Number(product.price)).filter((price) => price > 0);
    return {
      category,
      offerCount: offers.length,
      companyCount: new Set(offers.map((product) => product.companyId)).size,
      avgPrice: average(prices),
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
      avgValueForMoney: average(offers.map((product) => Number(product.valueForMoney ?? 0))),
      stockUnits: sumBy(offers, (product) => product.freeStock),
      capacityUnits: resolveCapacityUnits(products),
      backlogUnits: sumBy(products, (product) => product.backlogUnits)
    };
  });
}

export { buildCompanySnapshots, buildMarketSnapshots };
