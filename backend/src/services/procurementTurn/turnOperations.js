import { parameterMap } from '../../companies/agentParameterCatalog.js';
import { resolveClearanceAge, resolveClearanceDiscount, resolveClearanceTurn, resolveProductLimits } from '../../companies/clearancePolicy.js';
import { resolveKnowledgeFloor } from '../../companies/coreCategoryPolicy.js';
import { resolveAnnualPlan, resolveContractDemand, updateDemandForecast } from '../../companies/demandForecastPolicy.js';
import { resolveForecastTrend, resolveLifecyclePhase } from '../../companies/lifecyclePolicy.js';
import { resolveTotalAdjustment, resolveUnitPrice, stepTowards } from '../../companies/marketPricePolicy.js';
import { buildNegotiationHoldIndex } from '../../companies/negotiationHoldPolicy.js';
import {
  isNewProductionProfitable,
  isProductWithdrawn,
  resolveWithdrawnTurn,
  resolveBaselineDemand,
  resolveCategoryShareDemand,
  resolvePlanningDemand,
  resolveProductionStatus,
  resolveSalesStatus,
  resolveStockTarget
} from '../../companies/productionPlanPolicy.js';
import { isEstablishedSuccessor } from '../../companies/successorPolicy.js';
import { resolveDecayedLevel } from '../../companies/technologyPolicy.js';
import { BASE_STOCK_RULES, DORMANCY_RULES } from '../../companies/companyConstants.js';
import { updateProduct, upsertCompetency } from '../../repositories/simulationCompanyProductRepository.js';
import { expireNegotiations, listOpenNegotiationsForHolds } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { resolveComparableCompetitorLevel } from '../companies/companyProductViews.js';
import { finishClearance } from './turnClearance.js';
import { operateLines } from './turnLines.js';
import { planStockOrders, resolveAnnualPlanInput } from './turnStockPlanning.js';

// Operativne politike poteza (REQ-SW-166, REQ-SW-186, REQ-SW-187): prognoza, statusi, pomak cene,
// pokretni nalog za zalihu i uspavani proizvodi; stanja linija su u turnLines.js.
const WAR_CATEGORIES = new Set(['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'pvo']);

function periodNetOrders(context, productId) {
  return resolveContractDemand({ events: context.events, contracts: context.contracts, productId, period: context.timeline.turn - 1 });
}

// Novi ugovori potpisani u proteklom potezu; rasprodatost postoji samo kad nova narudzbina zatekne praznu zalihu (REQ-SW-202).
function periodSignedOrders(context, productId) {
  const period = context.timeline.turn - 1;
  return context.events.filter((event) => event.productId === productId && event.turn === period && event.eventType === 'order')
    .reduce((sum, event) => sum + event.quantity, 0);
}


function hasRejectedDemand(context, productId) {
  return (context.demandSignals ?? []).some((signal) => signal.productId === productId && signal.turn === context.timeline.turn - 1 && signal.shortfall > 0);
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

// Bez ijedne narudzbe u kategoriji poslije praga uspavanosti firma ne puni skladiste novim modelima (REQ-SW-1490).
function hasCategoryBuyers(context, product) {
  const siblings = context.productViews.filter((entry) => entry.companyId === product.companyId && entry.category === product.category);
  return siblings.some((entry) => entry.ordersLast4 > 0) || !siblings.some((entry) => entry.dormant);
}

// Cijena ide korak po korak ka cilju, a na rasprodaji prati popust koji raste svakog poteza (REQ-SW-1493).
function resolveTurnPrice(product, limits, turn) {
  const stepped = stepTowards(product.marketAdjustment, product.targetAdjustment, limits.step);
  const age = resolveClearanceAge(product, turn);
  const marketAdjustment = age === null ? stepped : Math.min(stepped, -resolveClearanceDiscount(age));
  return { marketAdjustment, price: resolveUnitPrice(product.baseValue, resolveTotalAdjustment(marketAdjustment, 0, resolveProductLimits(product, limits, turn))) };
}

async function operateProduct(context, company, product, parameters) {
  const { timeline, limits } = context;
  const remainingStock = await finishClearance(context, company, product);
  const orders = periodNetOrders(context, product.id);
  // Pun kapacitet guse potpise; odbijeni upit kupca u potezu je takodje propustena prodaja (REQ-SW-225).
  const soldOut = product.freeStock === 0 && (periodSignedOrders(context, product.id) > 0 || hasRejectedDemand(context, product.id));
  // Ugovori se proizvode po narudzbi: prazna zaliha ne znaci izgubljenu prodaju, pa prognoza nije cenzurisana (REQ-SW-192).
  const forecast = updateDemandForecast(product.forecast, Math.max(0, orders), parameters.forecastAlpha);
  const stockOrders = context.orders.filter((order) => order.productId === product.id && !order.contractBatchId);
  const pendingStock = stockOrders.reduce((sum, order) => sum + order.remaining, 0);
  const startedStock = stockOrders.filter((order) => order.completed > 0 || order.carriedWork > 0).reduce((sum, order) => sum + order.remaining, 0);
  const phase = resolveLifecyclePhase({
    dormant: product.dormant, turnsWithoutOrders: product.turnsWithoutOrders, dormantTurns: DORMANCY_RULES.noOrderTurns, hasLines: product.hasLines,
    phase: product.phase, currentTurn: timeline.turn, launchedTurn: product.launchedTurn, productionStatus: product.productionStatus,
    freeStock: remainingStock, isLastModel: product.isLastModel, hasObligations: product.backlogUnits > 0 || pendingStock > 0 || product.reservedStock > 0,
    trialSoldShare: product.trialUnits > 0 ? (product.trialSold + Math.max(0, orders)) / product.trialUnits : 1,
    hasSignedContract: product.ordersLast4 > 0,
    successorLaunched: context.productViews.some((entry) => isEstablishedSuccessor(entry, product)),
    techGap: resolveComparableCompetitorLevel(context.productViews, product) - product.level,
    forecastTrend: resolveForecastTrend(product.forecastTrend, product.forecast, forecast),
    losingShare: isLosingShare(context, product)
  });
  const clearanceTurn = resolveClearanceTurn(product, phase, timeline.turn);
  const { marketAdjustment, price } = resolveTurnPrice({ ...product, phase, clearanceTurn }, limits, timeline.turn);
  const warBoost = WAR_CATEGORIES.has(product.category) ? context.market.signals.war * parameters.signalWarWeight * 4 : 0;
  const budgetBoost = Number(context.market.signals.budget || 0) * parameters.signalBudgetWeight * 4;
  const categoryStats = context.market.categories[product.category];
  const planningForecast = resolvePlanningDemand({
    forecast,
    categoryShare: categoryStats && !product.dormant ? resolveCategoryShareDemand(categoryStats) : 0,
    baseline: resolveBaselineDemand({ phase, canProduce: product.canProduce, unitsPerTurn: product.capacityUnitsPerTurn ?? product.unitsPerTurn, siblingCount: countStockSiblings(context, product), hasBuyers: hasCategoryBuyers(context, product) }),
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
  const replenish = await planStockOrders(context, company, product, { phase, productionStatus, target, profitable, startedStock });

  const annual = timeline.isAnnualReview
    ? resolveAnnualPlan({ previousPlan: product.annualPlan, ...resolveAnnualPlanInput(product), freeStock: product.freeStock, forecast, soldOutTurns: product.soldOutTurns })
    : { plan: product.annualPlan };

  const salesStatus = resolveSalesStatus({ phase, freeStock: remainingStock, canProduce: product.canProduce && productionStatus !== 'stopped', adjustment: marketAdjustment });
  await updateProduct(product.id, {
    forecast,
    forecastTrend: resolveForecastTrend(product.forecastTrend, product.forecast, forecast),
    phase,
    clearanceTurn,
    productionStatus,
    salesStatus,
    withdrawnTurn: resolveWithdrawnTurn({ withdrawn: isProductWithdrawn({ phase, salesStatus }), previousTurn: product.withdrawnTurn, currentTurn: timeline.turn }),
    marketAdjustment,
    turnsAvailableNoSale: noSale,
    soldOutTurns: soldOut ? product.soldOutTurns + 1 : 0,
    trialSold: phase === 'trial' || product.phase === 'trial' ? product.trialSold + Math.max(0, orders) : product.trialSold,
    annualPlan: annual.plan
  });
  return replenish > 0;
}

async function decayCompetencies(context, company) {
  for (const competency of context.competencies.filter((entry) => entry.companyId === company.id)) {
    const level = resolveDecayedLevel(competency, context.timeline.turn, resolveKnowledgeFloor(company, context.lines, competency.category));
    if (level !== competency.techLevel) await upsertCompetency(company.id, { ...competency, techLevel: level });
  }
}

// Roba iz otvorenih pregovora ne ide u izvoz dok ponuda vazi.
async function loadHeldStock(context) {
  return buildNegotiationHoldIndex(await listOpenNegotiationsForHolds(context.simulationId, context.timeline.turn)).heldStockByProduct;
}

async function processOperations(baseContext) {
  const context = { ...baseContext, heldStockByProduct: await loadHeldStock(baseContext) };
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
