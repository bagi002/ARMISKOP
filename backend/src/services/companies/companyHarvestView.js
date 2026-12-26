import { resolveKeptCategories } from '../../companies/coreCategoryPolicy.js';
import { resolveHarvestedCategories } from '../../companies/portfolioPolicy.js';

// Kategorije firme u zetvi iz jednog preseka industrije (REQ-SW-186, REQ-SW-188).
// Glavna kategorija i kategorija u kojoj je firma posljednji proizvodjac nisu u zetvi (REQ-SW-1490).
function resolveCompanyHarvest(context, companyId) {
  const company = context.companies.find((entry) => entry.id === companyId);
  const kept = company ? resolveKeptCategories(company, context.lines) : new Set();
  const harvested = resolveHarvestedCategories({
    companyId,
    categories: context.market.categories,
    products: context.productViews.filter((product) => product.companyId === companyId),
    lines: context.lines.filter((line) => line.companyId === companyId),
    contractOrders: context.orders.filter((order) => order.companyId === companyId && order.contractBatchId),
    projects: context.projects.filter((project) => project.companyId === companyId)
  });
  return new Set([...harvested].filter((category) => !kept.has(category)));
}

export { resolveCompanyHarvest };
