import { BASE_STOCK_RULES } from './companyConstants.js';

// Dopuna zalihe i statusi proizvodnje/prodaje (plan 6.2, 10.1-D).
// Udeo traznje kategorije po ponudi: model iz trazene kategorije drzi zalihu i bez sopstvenih narudzbina (REQ-SW-179).
function resolveCategoryShareDemand({ ordersLast4, offersCount, closedShare = 0 }) {
  const perTurn = Math.max(0, Number(ordersLast4 || 0)) / 4;
  const open = 1 - Math.min(1, Math.max(0, Number(closedShare || 0)));
  return perTurn * open / Math.max(1, Number(offersCount || 0));
}

// Osnovna traznja: deo poteza ucinka linije, podeljen medju proizvodima firme u kategoriji.
function resolveBaselineDemand({ phase, canProduce, unitsPerTurn, siblingCount, hasBuyers = true }) {
  if (!canProduce || !BASE_STOCK_RULES.phases.includes(phase)) return 0;
  return Math.max(0, Number(unitsPerTurn || 0)) * BASE_STOCK_RULES.outputShare * (hasBuyers ? 1 : BASE_STOCK_RULES.idleMarketShare) / Math.max(1, Number(siblingCount || 1));
}

function resolvePlanningDemand({ forecast, categoryShare = 0, baseline = 0, demandBoost = 0 }) {
  const base = Math.max(Number(forecast || 0), Number(categoryShare || 0), Number(baseline || 0));
  return Number((base + Math.max(0, Number(demandBoost || 0))).toFixed(3));
}

function resolveStockTarget({ forecast, stockTargetTurns, speculativeTurns = 0, signalBoost = 0 }) {
  const demand = Math.max(0, Number(forecast || 0));
  const boost = Math.min(1, Math.max(0, Number(signalBoost || 0)));
  return Math.ceil(demand * Number(stockTargetTurns || 0) + demand * Number(speculativeTurns || 0) * boost);
}

// Nova proizvodnja za zalihu samo ako cena pokriva varijabilni trosak i minimalnu marzu.
function isNewProductionProfitable(offerPrice, unitCost, minMargin) {
  return Number(offerPrice) >= Number(unitCost) * (1 + Number(minMargin || 0));
}

function resolveReplenishment({ productionStatus, freeStock, pendingStockUnits, target, profitable }) {
  if (!profitable || ['paused', 'stopped', 'on_order'].includes(productionStatus)) return 0;
  return Math.max(0, Number(target || 0) - Number(freeStock || 0) - Number(pendingStockUnits || 0));
}

function resolveProductionStatus({ current, phase, freeStock, target, forecast, turnsAvailableNoSale, profitable }) {
  if (current === 'stopped' || phase === 'clearance' || phase === 'archived') return 'stopped';
  if (phase === 'trial') return 'trial';
  if (!profitable) return Number(forecast) > 0 ? 'on_order' : 'paused';
  if (Number(freeStock) >= Number(target) && Number(turnsAvailableNoSale) >= 1) return 'paused';
  if (Number(freeStock) >= Number(target) * 0.5 && Number(target) > 0) return 'reduced';
  return Number(target) > 0 ? 'regular' : 'on_order';
}

function resolveSalesStatus({ phase, freeStock, canProduce, adjustment }) {
  if (phase === 'archived') return 'withdrawn';
  if (phase === 'clearance') return Number(freeStock) > 0 ? 'clearance' : 'withdrawn';
  if (Number(freeStock) <= 0 && !canProduce) return 'unavailable';
  return Number(adjustment) <= -0.03 ? 'discounted' : 'regular';
}

// Povucen je proizvod koji vise nije u ponudi: arhiviran, rasprodat ili bez zalihe i bez proizvodnje (REQ-SW-222).
const WITHDRAWN_SALES_STATUSES = new Set(['withdrawn', 'unavailable']);
const LEGACY_WITHDRAWN_TURN = -9999;

function isProductWithdrawn(product) {
  return product.phase === 'archived' || WITHDRAWN_SALES_STATUSES.has(product.salesStatus);
}

// Potez povlacenja se upisuje samo pri prvom povlacenju i brise se ako se proizvod vrati u ponudu (REQ-SW-222).
function resolveWithdrawnTurn({ withdrawn, previousTurn, currentTurn }) {
  if (!withdrawn) return null;
  return previousTurn === null || previousTurn === undefined ? currentTurn : previousTurn;
}

export {
  LEGACY_WITHDRAWN_TURN,
  isProductWithdrawn,
  resolveWithdrawnTurn,
  isNewProductionProfitable,
  resolveBaselineDemand,
  resolveCategoryShareDemand,
  resolvePlanningDemand,
  resolveProductionStatus,
  resolveReplenishment,
  resolveSalesStatus,
  resolveStockTarget
};
