import { resolveHarvestedCategories } from '../../companies/portfolioPolicy.js';

// Kategorije firme u zetvi iz jednog preseka industrije (REQ-SW-186, REQ-SW-188).
function resolveCompanyHarvest(context, companyId) {
  return resolveHarvestedCategories({
    companyId,
    categories: context.market.categories,
    products: context.productViews.filter((product) => product.companyId === companyId),
    lines: context.lines.filter((line) => line.companyId === companyId),
    contractOrders: context.orders.filter((order) => order.companyId === companyId && order.contractBatchId),
    projects: context.projects.filter((project) => project.companyId === companyId)
  });
}

export { resolveCompanyHarvest };
