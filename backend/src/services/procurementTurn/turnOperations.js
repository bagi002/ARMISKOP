import { parameterMap } from '../../companies/agentParameterCatalog.js';
import { resolveLineStateTransition } from '../../companies/capacityPolicy.js';
import { resolveAnnualPlan, resolveContractDemand, updateDemandForecast } from '../../companies/demandForecastPolicy.js';
import { resolveForecastTrend, resolveLifecyclePhase } from '../../companies/lifecyclePolicy.js';
import { resolveTotalAdjustment, resolveUnitPrice, stepTowards } from '../../companies/marketPricePolicy.js';
import {
  isNewProductionProfitable,
  resolveBaselineDemand,
  resolveCategoryShareDemand,
  resolvePlanningDemand,
  resolveProductionStatus,
  resolveReplenishment,
  resolveSalesStatus,
  resolveStockTarget
} from '../../companies/productionPlanPolicy.js';
import { isEstablishedSuccessor } from '../../companies/successorPolicy.js';
import { resolveDecayedLevel } from '../../companies/technologyPolicy.js';
import { BASE_STOCK_RULES, CAPACITY_RULES } from '../../companies/companyConstants.js';
import { recordLedger } from '../../repositories/simulationCompanyRepository.js';
import { replanStockOrder, updateLine } from '../../repositories/simulationCompanyAssetRepository.js';
import { updateProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { expireNegotiations } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { resolveComparableCompetitorLevel } from '../companies/companyProductViews.js';
import { resolveCompanyHarvest } from '../companies/companyHarvestView.js';

// Operativne politike poteza (REQ-SW-166, REQ-SW-186, REQ-SW-187): prognoza, statusi, pomak cene,
// pokretni nalog za zalihu, uspavani proizvodi i stanja linija uz zetvu kategorije.
const WAR_CATEGORIES = new Set(['tanks', 'armored_vehicles', 'artillery', 'pvo']);

function periodNetOrders(context, productId) {
  return resolveContractDemand({ events: context.events, contracts: context.contracts, productId, period: context.timeline.turn - 1 });
}

// Novi ugovori potpisani u proteklom potezu; rasprodatost postoji samo kad nova narudzbina zatekne praznu zalihu (REQ-SW-202).
function periodSignedOrders(context, productId) {
  const period = context.timeline.turn - 1;
  return context.events.filter((event) => event.productId === productId && event.turn === period && event.eventType === 'order')
    .reduce((sum, event) => sum + event.quantity, 0);
}


// Gubitak udela: udeo proizvoda pada za 30%, a traznja kategorije ne pada vise od 20%.
function isLosingShare(context, product) {
  const stats = context.market.categories[product.category];
  if (!stats || stats.ordersPrev4 <= 0 || stats.ordersLast4 < stats.ordersPrev4 * 0.8) return false;
  const before = product.ordersPrev4 / stats.ordersPrev4;
  const now = product.ordersLast4 / Math.max(1, stats.ordersLast4);
  return before > 0 && now < before * 0.7;
}

function countStockSiblings(context, product) {
  return context.productViews.filter((entry) => entry.companyId === product.companyId && entry.category === product.category
    && entry.canProduce && BASE_STOCK_RULES.phases.includes(entry.phase)).length;
}

async function operateProduct(context, company, product, parameters) {
  const { timeline, limits } = context;
  const orders = periodNetOrders(context, product.id);
  const soldOut = product.freeStock === 0 && periodSignedOrders(context, product.id) > 0;
  // Ugovori se proizvode po narudzbi: prazna zaliha ne znaci izgubljenu prodaju, pa prognoza nije cenzurisana (REQ-SW-192).
  const forecast = updateDemandForecast(product.forecast, Math.max(0, orders), parameters.forecastAlpha);
  const stockOrders = context.orders.filter((order) => order.productId === product.id && !order.contractBatchId);
  const pendingStock = stockOrders.reduce((sum, order) => sum + order.remaining, 0);
  const startedStock = stockOrders.filter((order) => order.completed > 0 || order.carriedWork > 0).reduce((sum, order) => sum + order.remaining, 0);
  const phase = resolveLifecyclePhase({
    dormant: product.dormant,
    phase: product.phase, currentTurn: timeline.turn, launchedTurn: product.launchedTurn, productionStatus: product.productionStatus,
    freeStock: product.freeStock, hasObligations: product.backlogUnits > 0 || pendingStock > 0 || product.reservedStock > 0,
    trialSoldShare: product.trialUnits > 0 ? (product.trialSold + Math.max(0, orders)) / product.trialUnits : 1,
    hasSignedContract: product.ordersLast4 > 0,
    successorLaunched: context.productViews.some((entry) => isEstablishedSuccessor(entry, product)),
    techGap: resolveComparableCompetitorLevel(context.productViews, product) - product.level,
    forecastTrend: resolveForecastTrend(product.forecastTrend, product.forecast, forecast),
    losingShare: isLosingShare(context, product)
  });
  const marketAdjustment = stepTowards(product.marketAdjustment, product.targetAdjustment, limits.step);
  const price = resolveUnitPrice(product.baseValue, resolveTotalAdjustment(marketAdjustment, 0, limits));
  const warBoost = WAR_CATEGORIES.has(product.category) ? context.market.signals.war * parameters.signalWarWeight * 4 : 0;
  const budgetBoost = Number(context.market.signals.budget || 0) * parameters.signalBudgetWeight * 4;
  const categoryStats = context.market.categories[product.category];
  const planningForecast = resolvePlanningDemand({
    forecast,
    categoryShare: categoryStats && !product.dormant ? resolveCategoryShareDemand(categoryStats) : 0,
    baseline: resolveBaselineDemand({ phase, canProduce: product.canProduce, unitsPerTurn: product.unitsPerTurn, siblingCount: countStockSiblings(context, product) }),
    demandBoost: product.demandBoost
  });
  const target = resolveStockTarget({
    forecast: planningForecast, stockTargetTurns: parameters.stockTargetTurns, speculativeTurns: parameters.speculativeStockTurns, signalBoost: warBoost + budgetBoost
  });
  const profitable = isNewProductionProfitable(price, product.unitCost, parameters.minNewProductionMargin);
  const noSale = product.freeStock > 0 && orders <= 0 ? product.turnsAvailableNoSale + 1 : 0;
  const productionStatus = resolveProductionStatus({
    current: product.productionStatus, phase, freeStock: product.freeStock, target, forecast: planningForecast, turnsAvailableNoSale: noSale, profitable
  });
  const replenish = phase === 'trial' || company.status === 'crisis' ? 0
    : resolveReplenishment({ productionStatus, freeStock: product.freeStock, pendingStockUnits: startedStock, target, profitable });
  await replanStockOrder({ simulationId: context.simulationId, companyId: company.id, productId: product.id, quantity: replenish, unitCost: product.unitCost, turn: timeline.turn });

  const annual = timeline.isAnnualReview
    ? resolveAnnualPlan({ previousPlan: product.annualPlan, yearlyOrders: product.ordersLast4 + Math.max(0, orders), freeStock: product.freeStock, forecast, soldOutTurns: product.soldOutTurns, utilization: 1 })
    : { plan: product.annualPlan };

  await updateProduct(product.id, {
    forecast,
    forecastTrend: resolveForecastTrend(product.forecastTrend, product.forecast, forecast),
    phase,
    productionStatus,
    salesStatus: resolveSalesStatus({ phase, freeStock: product.freeStock, canProduce: product.canProduce && productionStatus !== 'stopped', adjustment: marketAdjustment }),
    marketAdjustment,
    turnsAvailableNoSale: noSale,
    soldOutTurns: soldOut ? product.soldOutTurns + 1 : 0,
    trialSold: phase === 'trial' || product.phase === 'trial' ? product.trialSold + Math.max(0, orders) : product.trialSold,
    annualPlan: annual.plan
  });
  return replenish > 0;
}

// Konzervisana linija se ponovo pokrece kada stigne posao: 5% investicije i dva poteza pripreme.
async function reactivateLine(context, company, line) {
  await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'maintenance',
    amount: -line.investmentValue * CAPACITY_RULES.reactivationShare, referenceType: 'line', referenceId: line.id, note: 'Reaktivacija konzervisane linije' });
  await updateLine(line.id, { state: 'building', readyTurn: context.timeline.turn + 2, idleTurns: 0 });
}

// newStockCategories: kategorije sa planiranim nalogom za zalihu posle ovog poteza (nezapoceti nalozi su preplanirani).
async function operateLines(context, company, newStockCategories) {
  const openCategories = new Set(context.orders
    .filter((order) => order.companyId === company.id && (order.contractBatchId || order.completed > 0 || order.carriedWork > 0))
    .map((order) => context.productViews.find((product) => product.id === order.productId)?.category));
  newStockCategories.forEach((category) => openCategories.add(category));
  const harvested = resolveCompanyHarvest(context, company.id);
  // Konzervisana linija koja se ne reaktivira i dalje broji poteze bez posla (REQ-SW-186).
  for (const line of context.lines.filter((entry) => entry.companyId === company.id && entry.state === 'mothballed')) {
    const workable = context.lines.some((other) => other.companyId === company.id && other.category === line.category && ['active', 'idle', 'building'].includes(other.state));
    if (openCategories.has(line.category) && !workable && company.status !== 'crisis') await reactivateLine(context, company, line);
    else await updateLine(line.id, { idleTurns: line.idleTurns + 1 });
  }
  for (const line of context.lines.filter((entry) => entry.companyId === company.id && ['active', 'idle'].includes(entry.state))) {
    const next = resolveLineStateTransition(line, {
      hasWork: openCategories.has(line.category), idleTurns: line.idleTurns, harvesting: harvested.has(line.category), inCrisis: company.status === 'crisis'
    });
    if (next !== line.state) await updateLine(line.id, { state: next });
  }
}

async function decayCompetencies(context, company) {
  for (const competency of context.competencies.filter((entry) => entry.companyId === company.id)) {
    const level = resolveDecayedLevel(competency, context.timeline.turn);
    if (level !== competency.techLevel) await upsertCompetency(company.id, { ...competency, techLevel: level });
  }
}

async function processOperations(context) {
  for (const company of context.companies) {
    const parameters = parameterMap(context.parametersByCompany.get(company.id));
    const newStockCategories = new Set();
    for (const product of context.productViews.filter((entry) => entry.companyId === company.id && entry.phase !== 'archived')) {
      if (await operateProduct(context, company, product, parameters)) newStockCategories.add(product.category);
    }
    await operateLines(context, company, newStockCategories);
    await decayCompetencies(context, company);
  }
  await expireNegotiations(context.simulationId, context.timeline.turn);
}

export { processOperations };
