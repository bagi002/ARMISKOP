import { resolveCategoryUtilization } from '../../companies/agent/commercialPolicy.js';
import { buyersPreferPrice } from '../../companies/agent/estimateLearning.js';
import { resolveWorkPoints } from '../../companies/productDesignPolicy.js';
import { parameterMap } from '../../companies/agentParameterCatalog.js';
import { resolveClearanceAge, resolveClearanceDiscount, resolveProductLimits } from '../../companies/clearancePolicy.js';
import { PROJECT_RULES } from '../../companies/companyConstants.js';
import { findCompanyProfile } from '../../companies/companyProfiles.js';
import { resolvePrimaryCategory } from '../../companies/coreCategoryPolicy.js';
import { all } from '../../config/database.js';
import {
  describeAdjustment,
  resolveAdjustmentFloor,
  resolveCompetitionSignal,
  resolveCostSignal,
  resolveLaunchSignal,
  resolveLiquiditySignal,
  resolveObsolescenceSignal,
  resolveSupplyDemandSignal,
  resolveTargetAdjustment
} from '../../companies/marketPricePolicy.js';
import { classifyProduct } from '../../companies/portfolioPolicy.js';
import { isMarketBuyer } from './marketIntelService.js';
import { isEstablishedSuccessor, isLiveSuccessor, resolveSuccessorNeed } from '../../companies/successorPolicy.js';
import { listEstimates, listExperiments } from '../../repositories/simulationCompanyMemoryRepository.js';
import { listCustomerFamilies } from '../../repositories/simulationProcurementDeliveryRepository.js';
import { countOpenProactiveOffers, listLastProactiveTurns } from '../../repositories/simulationProcurementNegotiationRepository.js';
import { resolveCompanyHarvest } from './companyHarvestView.js';
import { findNewerFamily, loadUsedFamilies } from './modelNamingService.js';
import { resolveComparableCompetitorLevel } from './companyProductViews.js';

// Snimak jedne firme za sjednicu uprave (REQ-SW-169): brojke racunaju pravila, bez privatnih podataka drugih firmi.
function leadTime(product) {
  return product.freeStock > 0 ? 0 : (product.leadTimeTurns ?? 99);
}

function enrichProduct(context, company, product, parameters, companyProducts) {
  const turn = context.timeline.turn;
  const limits = resolveProductLimits(product, context.limits, turn);
  const clearanceAge = resolveClearanceAge(product, turn);
  const competitors = context.productViews.filter((other) => other.companyId !== company.id && other.category === product.category && other.available);
  const comparables = competitors.filter((other) => Math.abs(other.combatPoints - product.combatPoints) <= 0.25 * product.combatPoints)
    .map((other) => ({ valueForMoney: other.valueForMoney, leadTimeTurns: leadTime(other), isAvailable: true }));
  const bestCompetitorLevel = resolveComparableCompetitorLevel(context.productViews, product);
  const successorExists = companyProducts.some((other) => isEstablishedSuccessor(other, product));
  const liveSuccessor = companyProducts.some((other) => isLiveSuccessor(other, product));
  const stats = context.market.categories[product.category];
  const parts = {
    supply: resolveSupplyDemandSignal({
      freeStock: product.freeStock, forecast: product.forecast, soldOutTurns: product.soldOutTurns,
      ordersRatio: product.ordersLast4 / Math.max(1, product.forecast * 4), turnsAvailableNoSale: product.turnsAvailableNoSale,
      clearanceDiscount: clearanceAge === null ? 0 : resolveClearanceDiscount(clearanceAge), isDormant: product.dormant
    }),
    competition: resolveCompetitionSignal({ valueForMoney: product.valueForMoney, leadTimeTurns: leadTime(product) }, comparables),
    cost: resolveCostSignal(product.unitCost, product.baseValue),
    obsolescence: resolveObsolescenceSignal({
      isClearance: product.phase === 'clearance', isEconomyOffer: product.position === 'economy',
      hasBetterReplacement: successorExists || bestCompetitorLevel >= product.level + 0.05, demandFalling: product.forecastTrend < 0
    }),
    launch: resolveLaunchSignal(product.ageTurns, product.launchStrategy),
    stance: { value: parameters.priceAggressiveness * 0.02, reason: 'cjenovni stav firme' },
    liquidity: resolveLiquiditySignal({ inCrisis: company.status === 'crisis', freeStock: product.freeStock, forecast: product.forecast })
  };
  const liquidation = product.freeStock > 0 && (product.dormant || product.phase === 'clearance');
  const recommendedAdjustment = resolveTargetAdjustment(parts, limits, { liquidation });
  const share = stats.ordersLast4 > 0 ? product.ordersLast4 / stats.ordersLast4 : 0;
  const shareBefore = stats.ordersPrev4 > 0 ? product.ordersPrev4 / stats.ordersPrev4 : share;
  const competency = context.competencies.find((entry) => entry.companyId === company.id && entry.category === product.category);
  const need = resolveSuccessorNeed({
    techLevel: competency?.techLevel ?? product.level, productLevel: product.level, bestCompetitorLevel, shareNow: share, shareBefore,
    marginNow: product.marginNow, marginBefore: product.marginBefore, ageTurns: product.ageTurns, typicalLifecycle: parameters.typicalLifecycle
  });
  const family = companyProducts.filter((other) => other.family === product.family && other.phase !== 'archived');

  return {
    ...product,
    recommendedAdjustment,
    adjustmentFloor: resolveAdjustmentFloor(limits, liquidation),
    adjustmentReason: describeAdjustment(recommendedAdjustment, parts),
    share,
    shareBefore,
    sni: need.sni,
    sniParts: need.parts,
    portfolioClass: classifyProduct({ share, demandGrowth: (product.ordersLast4 - product.ordersPrev4) / Math.max(1, product.ordersPrev4), marginRate: product.marginNow, minMargin: parameters.minNewProductionMargin }),
    upgradesInFamily: Math.max(0, family.filter((other) => other.variant === 'base').length - 1),
    hasEconomyVariant: family.some((other) => other.variant === 'economy'),
    hasSpecializedVariant: family.some((other) => other.variant === 'specialized'),
    successorExists,
    liveSuccessor,
    // Posljednji model kategorije koju firma ne napusta ceka nasljednika (REQ-SW-1490).
    stopRecommended: product.phase === 'decline' && !product.isLastModel && (successorExists || product.price < product.unitCost * (1 + parameters.minNewProductionMargin))
  };
}

async function resolveRecentOfferRejectRate(companyId, turn) {
  const rows = await all(
    `SELECT status, COUNT(*) AS total FROM simulation_procurement_negotiations
     WHERE company_id = ? AND created_turn >= ? AND status IN ('signed', 'cancelled', 'expired', 'rejected') GROUP BY status;`,
    [companyId, turn - 4]
  );
  const byStatus = Object.fromEntries(rows.map((row) => [row.status, Number(row.total)]));
  const closed = (byStatus.signed ?? 0) + (byStatus.cancelled ?? 0) + (byStatus.expired ?? 0);
  const rejected = byStatus.rejected ?? 0;
  const total = rejected + closed;
  return total > 0 ? rejected / total : 0;
}

function resolveCategoryUtilizationMap(context, company, lines) {
  const turn = context.timeline.turn;
  const categories = [...new Set(lines.map((line) => line.category))];
  return Object.fromEntries(categories.map((category) => {
    const categoryLines = lines.filter((line) => line.category === category);
    const committed = context.orders
      .filter((order) => order.companyId === company.id && (order.contractBatchId || order.negotiationId))
      .map((order) => {
        const orderProduct = context.productViews.find((entry) => entry.id === order.productId);
        return orderProduct?.category === category
          ? { dueTurn: order.dueTurn, remainingWork: Math.max(0, order.remaining * resolveWorkPoints(orderProduct) - order.carriedWork) }
          : null;
      })
      .filter(Boolean);
    return [category, resolveCategoryUtilization(categoryLines, committed, turn)];
  }));
}

// Naziv novije porodice kojoj je vrijeme doslo; null znaci da firma moze samo na novu verziju (REQ-SW-1488).
async function attachNewerFamilies(context, company, products) {
  const launchTurn = context.timeline.turn + PROJECT_RULES.family.turns;
  const used = await loadUsedFamilies(context.simulationId);
  return products.map((product) => ({
    ...product, newerFamily: ['trial', 'clearance'].includes(product.phase) ? null : findNewerFamily(context, company, product, launchTurn, used)?.name ?? null
  }));
}

async function buildAgentSnapshot(context, company) {
  const parameterRows = context.parametersByCompany.get(company.id) ?? [];
  const parameters = parameterMap(parameterRows);
  const companyProducts = context.productViews.filter((product) => product.companyId === company.id);
  const preferences = await listEstimates(company.id, 'pref:');
  const lastOffers = await listLastProactiveTurns(company.id);
  const families = await listCustomerFamilies(company.id);
  const experiments = await listExperiments(company.id, 10);
  const lines = context.lines.filter((line) => line.companyId === company.id && line.state !== 'sold');
  const categoryUtilization = resolveCategoryUtilizationMap(context, company, lines);
  const recentOfferRejectRate = await resolveRecentOfferRejectRate(company.id, context.timeline.turn);
  const avgUtilization = Object.values(categoryUtilization).length > 0
    ? Object.values(categoryUtilization).reduce((sum, value) => sum + value, 0) / Object.values(categoryUtilization).length
    : 1;

  return {
    turn: context.timeline.turn,
    year: context.timeline.year,
    month: context.timeline.month,
    isAnnualReview: context.timeline.isAnnualReview,
    policy: { limits: context.limits },
    company,
    parameters,
    parameterRows,
    kpis: company.kpis,
    finance: company.finance,
    products: await attachNewerFamilies(context, company, companyProducts.filter((product) => product.phase !== 'archived').map((product) => enrichProduct(context, company, product, parameters, companyProducts))),
    mission: { code: company.missionCode, primaryCategory: resolvePrimaryCategory(company), productMix: findCompanyProfile(company.code)?.mix ?? 'balanced' },
    lines,
    categoryUtilization,
    recentOfferRejectRate,
    commercialPressure: recentOfferRejectRate >= 0.3 || avgUtilization < Number(parameters.targetUtilization || 0.85) * 0.75,
    projects: context.projects.filter((project) => project.companyId === company.id),
    competencies: context.competencies.filter((entry) => entry.companyId === company.id)
      .map((entry) => ({ ...entry, hasLines: context.lines.some((line) => line.companyId === company.id && line.category === entry.category && line.state !== 'sold') })),
    lastCategoryEntryTurn: company.lastCategoryEntryTurn,
    harvestedCategories: [...resolveCompanyHarvest(context, company.id)],
    market: {
      categories: context.market.categories,
      signals: context.market.signals,
      buyersPreferPrice: Object.fromEntries(preferences.map((entry) => [entry.key.slice(5), buyersPreferPrice(entry.value)]))
    },
    buyers: context.buyers.filter(isMarketBuyer).map((buyer) => ({
      ...buyer, lastOfferTurn: lastOffers.get(buyer.id) ?? null, existingFamilies: families.get(buyer.id) ?? []
    })),
    openProactiveOffers: await countOpenProactiveOffers(company.id),
    runningExperiment: experiments.find((experiment) => experiment.status === 'running') ?? null,
    experimentHistory: experiments
  };
}

export { buildAgentSnapshot };
