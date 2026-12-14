import { DORMANCY_RULES } from '../../companies/companyConstants.js';
import { buildCapacityTimeline, resolveFirstAvailableTurn, resolveProducibleUnits, subtractCommittedWork } from '../../companies/leadTimePolicy.js';
import { summarizeDemandSignals } from '../../companies/demandSignalPolicy.js';
import { resolveTotalAdjustment, resolveUnitPrice } from '../../companies/marketPricePolicy.js';
import { resolveLearningFactor, resolveUnitCost } from '../../companies/productCostPolicy.js';
import { resolveBaseValue, resolveCombatPoints, resolveValueForMoney, resolveWorkPoints } from '../../companies/productDesignPolicy.js';
import { resolveFifoBaseValue } from '../../repositories/simulationCompanyInventoryRepository.js';

// Izvedeni pregled proizvoda (REQ-SW-160): cena, zaliha, rok, traznja, marza i zauzetost.
function groupBy(items, keyFn) {
  const map = new Map();
  items.forEach((item) => {
    const key = keyFn(item);
    const group = map.get(key);
    if (group) group.push(item);
    else map.set(key, [item]);
  });
  return map;
}

function sumOrders(events, fromTurn, toTurn) {
  return events.filter((event) => event.turn >= fromTurn && event.turn <= toTurn).reduce((sum, event) => sum + event.quantity, 0);
}

function buildCommittedWork(orders, productsById, companyId, category) {
  return orders
    .filter((order) => order.companyId === companyId && (order.contractBatchId || order.negotiationId) && productsById.get(order.productId)?.category === category)
    .map((order) => {
      const workPoints = resolveWorkPoints(productsById.get(order.productId));
      return { dueTurn: order.dueTurn, remainingWork: Math.max(0, order.remaining * workPoints - order.carriedWork) };
    });
}

// Potezi bez narudzbine od kasnijeg od lansiranja i ulaska firme u simulaciju (REQ-SW-186).
function resolveTurnsWithoutOrders(product, orderEvents, context) {
  const turn = context.timeline.turn;
  const observedFrom = Math.max(Number(product.launchedTurn ?? turn), context.seededTurnByCompany.get(product.companyId) ?? 0);
  const lastOrderTurn = orderEvents.filter((event) => event.quantity > 0).reduce((max, event) => Math.max(max, event.turn), -Infinity);
  return Math.max(0, turn - Math.max(observedFrom, lastOrderTurn));
}

// Pocetni katalog ima fiktivno lansiranje pre ulaska firme; na marketu je od ulaska firme u simulaciju (REQ-SW-222).
function resolveListing(product, context) {
  const seededTurn = context.seededTurnByCompany.get(product.companyId) ?? 0;
  return { listedTurn: Math.max(Number(product.launchedTurn), seededTurn), listedBeforeStart: Number(product.launchedTurn) < seededTurn };
}

// Slobodan kapacitet zavisi samo od firme i kategorije, pa ga proizvodi iste linije dijele (REQ-SW-793).
function resolveFreeTimeline(lines, product, context) {
  const key = `${product.companyId}:${product.category}`;
  if (!context.freeTimelines.has(key)) {
    context.freeTimelines.set(key, subtractCommittedWork(
      buildCapacityTimeline(lines, context.timeline.turn),
      buildCommittedWork(context.committedOrders, context.productsById, product.companyId, product.category)
    ));
  }
  return context.freeTimelines.get(key);
}

function buildProductView(product, context) {
  const { timeline, limits } = context;
  const turn = timeline.turn;
  const baseValue = resolveBaseValue(product);
  const workPoints = resolveWorkPoints(product);
  const learningFactor = resolveLearningFactor(product.cumulativeUnits, Math.max(2, product.trialUnits));
  const unitCost = resolveUnitCost(product, learningFactor);
  const lots = context.lotsByProduct.get(product.id) ?? [];
  const holds = context.negotiationHolds;
  const lotFreeStock = lots.reduce((sum, lot) => sum + lot.quantityFree, 0);
  const heldStock = Math.min(lotFreeStock, holds?.heldStockByProduct.get(product.id) ?? 0);
  const freeStock = lotFreeStock - heldStock;
  const reservedStock = lots.reduce((sum, lot) => sum + lot.quantityReserved, 0);
  const adjustment = resolveTotalAdjustment(product.marketAdjustment, 0, limits);
  const stockBaseValue = freeStock > 0 ? resolveFifoBaseValue(product, lots, timeline.date, 1) : baseValue;
  const lines = (context.linesByCompany.get(product.companyId) ?? []).filter((line) => line.category === product.category && line.state !== 'sold');
  const canProduce = product.productionStatus !== 'stopped' && !['clearance', 'archived'].includes(product.phase) && lines.length > 0;
  const freeTimeline = resolveFreeTimeline(lines, product, context);
  const needsSetup = !lines.some((line) => line.currentProductId === product.id);
  const firstTurn = canProduce ? resolveFirstAvailableTurn(freeTimeline, workPoints, needsSetup, turn) : null;
  // Najveca kolicina koju firma moze da isporuci u horizontu planiranja: zaliha + slobodan kapacitet (REQ-SW-224).
  const producibleUnits = canProduce ? resolveProducibleUnits(freeTimeline, workPoints, needsSetup, turn) : 0;
  const activePoints = lines.filter((line) => ['active', 'idle'].includes(line.state)).reduce((sum, line) => sum + line.capacityPoints, 0);
  const unitsPerTurn = activePoints / Math.max(1, workPoints);
  const orderEvents = context.ordersByProduct.get(product.id) ?? [];
  const recentOrders = orderEvents.filter((event) => event.turn > turn - 4);
  const orderValue = recentOrders.reduce((sum, event) => sum + event.value, 0);
  const orderUnits = recentOrders.reduce((sum, event) => sum + event.quantity, 0);
  const averageSalePrice = orderUnits > 0 ? orderValue / orderUnits : resolveUnitPrice(baseValue, adjustment);
  const backlogUnits = context.backlogByProduct.get(product.id) ?? 0;
  const price = resolveUnitPrice(baseValue, adjustment);
  const turnsWithoutOrders = resolveTurnsWithoutOrders(product, orderEvents, context);

  return {
    ...product,
    baseValue,
    workPoints,
    learningFactor: Number(learningFactor.toFixed(4)),
    unitCost,
    price,
    stockPrice: resolveUnitPrice(stockBaseValue, adjustment),
    stockBaseValue,
    combatPoints: resolveCombatPoints(product),
    valueForMoney: resolveValueForMoney(product, price),
    freeStock,
    reservedStock,
    heldStock,
    negotiationHeldUnits: holds?.heldUnitsByProduct.get(product.id) ?? 0,
    stockCost: lots.reduce((sum, lot) => sum + lot.quantityFree * lot.unitCost, 0),
    canProduce,
    available: product.phase !== 'archived' && product.salesStatus !== 'withdrawn' && (freeStock > 0 || canProduce),
    needsSetup,
    firstProductionTurn: firstTurn,
    leadTimeTurns: firstTurn ? firstTurn - turn : null,
    producibleUnits,
    maxOrderQuantity: freeStock + producibleUnits,
    unitsPerTurn: Number(unitsPerTurn.toFixed(2)),
    hasLines: lines.length > 0,
    capacityUnitsPerTurn: Number((lines.filter((line) => line.state !== 'building').reduce((sum, line) => sum + line.capacityPoints, 0) / Math.max(1, workPoints)).toFixed(2)),
    ...summarizeDemandSignals(context.demandSignals ?? [], { ...product, unitsPerTurn }, turn),
    ordersLast4: sumOrders(orderEvents, turn - 3, turn),
    ordersPrev4: sumOrders(orderEvents, turn - 7, turn - 4),
    marginNow: averageSalePrice > 0 ? (averageSalePrice - unitCost) / averageSalePrice : 0,
    marginBefore: price > 0 ? (price - unitCost) / price : 0,
    backlogUnits,
    backlogTurns: unitsPerTurn > 0 ? backlogUnits / unitsPerTurn : 0,
    ageTurns: turn - product.launchedTurn,
    ...resolveListing(product, context),
    turnsWithoutOrders,
    dormant: turnsWithoutOrders >= DORMANCY_RULES.noOrderTurns && backlogUnits === 0
  };
}

// Najbolji uporedivi konkurent: ista kategorija i pozicija, ili borbena moc u +-25% (plan 6.5, 6.6).
function resolveComparableCompetitorLevel(productViews, product) {
  const competitors = productViews.filter((other) => other.companyId !== product.companyId && other.category === product.category && other.available);
  const samePosition = competitors.filter((other) => other.position === product.position);
  const pool = samePosition.length > 0 ? samePosition
    : competitors.filter((other) => Math.abs(other.combatPoints - product.combatPoints) <= 0.25 * product.combatPoints);
  return pool.reduce((max, other) => Math.max(max, other.level), 0);
}

function buildProductViews(context) {
  const productsById = new Map(context.products.map((product) => [product.id, product]));
  const backlogByProduct = new Map();
  context.contracts.forEach((contract) => contract.batches
    .filter((batch) => ['pending', 'ready'].includes(batch.status))
    .forEach((batch) => backlogByProduct.set(contract.productId, (backlogByProduct.get(contract.productId) ?? 0) + batch.quantity)));

  const enriched = {
    ...context,
    committedOrders: [...context.orders, ...(context.negotiationHolds?.holdOrders ?? [])],
    productsById,
    freeTimelines: new Map(),
    backlogByProduct,
    lotsByProduct: groupBy(context.lots, (lot) => lot.productId),
    linesByCompany: groupBy(context.lines, (line) => line.companyId),
    seededTurnByCompany: new Map((context.companies ?? []).map((company) => [company.id, Number(company.seededTurn ?? 0)])),
    ordersByProduct: groupBy(context.events.filter((event) => event.eventType === 'order' && event.productId), (event) => event.productId)
  };
  // Model u razvoju za ugovor sa tendera (REQ-SW-297) nije ponuda niti deo zivotnog ciklusa dok se razvoj ne zavrsi.
  return context.products.filter((product) => product.phase !== 'development').map((product) => buildProductView(product, enriched));
}

export { buildProductViews, groupBy, resolveComparableCompetitorLevel };
