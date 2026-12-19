import { listAnnouncements, listEvents } from '../../repositories/simulationCompanyMarketRepository.js';
import { listContracts } from '../../repositories/simulationProcurementContractRepository.js';
import { emptyOrdered, loadOrderedWeaponsByCategory } from '../../repositories/procurement/orderedWeaponsRepository.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { loadContextFor } from './companyReadService.js';
import { isMarketBuyer } from './marketIntelService.js';
import { isProductWithdrawn } from '../../companies/productionPlanPolicy.js';

// Ponude marketa u kontekstu kupca i javni pregled trzista (REQ-SW-160, REQ-SW-171).
function toOffer(product, company) {
  return {
    id: product.id, name: product.name, family: product.family, category: product.category, attack: product.attack, defense: product.defense,
    health: product.health, combatPoints: product.combatPoints, level: product.level, position: product.position, variant: product.variant,
    phase: product.phase, productionStatus: product.productionStatus, salesStatus: product.salesStatus, baseValue: product.baseValue,
    marketAdjustment: product.marketAdjustment, targetAdjustment: product.targetAdjustment, adjustmentReason: product.adjustmentReason,
    price: product.price, stockPrice: product.stockPrice, valueForMoney: product.valueForMoney, freeStock: product.freeStock,
    reservedStock: product.reservedStock, heldStock: product.heldStock, negotiationHeldUnits: product.negotiationHeldUnits, canProduce: product.canProduce, leadTimeTurns: product.leadTimeTurns,
    firstProductionTurn: product.firstProductionTurn, unitsPerTurn: product.unitsPerTurn, ageTurns: product.ageTurns,
    producibleUnits: product.producibleUnits, maxOrderQuantity: product.maxOrderQuantity, capacityFull: product.available && product.maxOrderQuantity <= 0,
    launchedTurn: product.launchedTurn, listedTurn: product.listedTurn, listedBeforeStart: product.listedBeforeStart,
    withdrawnTurn: product.withdrawnTurn ?? null,
    companyId: company.id, companyName: company.name, companyCode: company.code, companyStatus: company.status,
    reliability: company.finance.metrics.onTimeRate
  };
}

function buildBuyerContext(context, buyer, contracts) {
  if (!buyer) return null;
  const turn = context.timeline.turn;
  const obligations = Array.from({ length: 8 }, (_, index) => {
    const dueTurn = turn + 1 + index;
    const amount = contracts.flatMap((contract) => contract.installments)
      .filter((installment) => installment.status === 'due' && installment.dueTurn === dueTurn)
      .reduce((sum, installment) => sum + installment.amount, 0);
    return { turn: dueTurn, amount };
  });
  const overdue = contracts.flatMap((contract) => contract.installments).filter((entry) => entry.status === 'due' && entry.dueTurn <= turn)
    .reduce((sum, entry) => sum + entry.amount, 0);
  // Kupac placa naoruzanje iz budzeta Vojska (REQ-SW-307); UN entitet nema kase pa vazi ukupan trezor.
  const budget = buyer.militaryBudget ?? buyer.budget;
  return { ...buyer, budget, budgetLabel: buyer.militaryBudget === null ? 'Budžet' : 'Budžet Vojska', obligations, overdue, obligationsTotal: obligations.reduce((sum, entry) => sum + entry.amount, 0) + overdue };
}

async function getMarketOffers(simulationIdValue, query = {}) {
  const context = await loadContextFor(simulationIdValue, { negotiationHolds: true });
  const stateId = query.stateId ? parsePositiveInteger(query.stateId, 'Drzava') : null;
  const buyer = stateId ? context.buyers.find((entry) => entry.id === stateId) ?? null : null;
  const companiesById = new Map(context.companies.map((company) => [company.id, company]));
  const contracts = buyer ? await listContracts(context.simulationId, { stateId: buyer.id, statuses: ['active', 'paused_payment', 'paused_delivery'] }) : [];

  const offers = context.productViews
    .filter((product) => !isProductWithdrawn(product))
    .map((product) => {
      const offer = toOffer(product, companiesById.get(product.companyId));
      let unavailableReason = null;
      if (!product.available) {
        unavailableReason = product.heldStock > 0
          ? 'Sva roba je rezervisana u otvorenim pregovorima, a proizvodnja je obustavljena.'
          : 'Nema robe i proizvodnja je obustavljena.';
      }
      if (buyer?.marketBan) unavailableReason = 'UN zabrana kupovine na marketu za ovu drzavu.';
      else if (buyer?.blockedCategories.includes(product.category)) unavailableReason = 'UN zabrana ove kategorije za ovu drzavu.';
      return { ...offer, unavailableReason };
    });

  return {
    timeline: context.timeline,
    buyers: context.buyers.filter(isMarketBuyer).map((entry) => ({ id: entry.id, name: entry.name })),
    buyer: buildBuyerContext(context, buyer, contracts),
    companies: context.companies.map((company) => ({ id: company.id, code: company.code, name: company.name, status: company.status })),
    offers
  };
}

// Ukupno naruceno po tipu za cijelo trziste i, uz izabranog kupca, za njegovu drzavu (REQ-SW-800).
async function loadOrdered(context, query) {
  const stateId = query.stateId ? parsePositiveInteger(query.stateId, 'Drzava') : null;
  const buyer = stateId ? context.buyers.find((entry) => entry.id === stateId) ?? null : null;
  const market = await loadOrderedWeaponsByCategory(context.simulationId);
  const state = buyer ? await loadOrderedWeaponsByCategory(context.simulationId, buyer.id) : null;
  return { buyer: buyer ? { id: buyer.id, name: buyer.name } : null, market, state };
}

async function getMarketOverview(simulationIdValue, query = {}) {
  const context = await loadContextFor(simulationIdValue, { negotiationHolds: true });
  const companyNames = Object.fromEntries(context.companies.map((company) => [company.id, company.name]));
  const ordered = await loadOrdered(context, query);
  return {
    timeline: context.timeline,
    orderedFor: ordered.buyer,
    categories: Object.values(context.market.categories).map((stats) => ({
      ...stats,
      orderedMarket: ordered.market[stats.category] ?? emptyOrdered(),
      orderedState: ordered.state ? ordered.state[stats.category] ?? emptyOrdered() : null,
      shares: Object.entries(stats.shares).map(([companyId, share]) => ({ companyId: Number(companyId), companyName: companyNames[companyId], share }))
        .sort((left, right) => right.share - left.share),
      shortage: context.productViews.filter((product) => product.category === stats.category && product.available && product.freeStock > 0).length === 0
    })),
    register: (await listEvents(context.simulationId, { fromTurn: context.timeline.turn - 12, types: ['delivery'] })).slice(0, 80),
    announcements: await listAnnouncements(context.simulationId, 40),
    reliability: context.companies.map((company) => ({ companyId: company.id, companyName: company.name, onTimeRate: company.finance.metrics.onTimeRate, status: company.status })),
    signals: context.market.signals,
    withdrawn: context.productViews.filter(isProductWithdrawn)
      .sort((left, right) => (right.withdrawnTurn ?? -Infinity) - (left.withdrawnTurn ?? -Infinity) || right.id - left.id)
      .map((product) => toOffer(product, context.companies.find((company) => company.id === product.companyId)))
  };
}

export { getMarketOffers, getMarketOverview };
