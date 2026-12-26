import { parameterMap } from '../../companies/agentParameterCatalog.js';
import {
  createInitialRating,
  resolveBuyerClass,
  resolveClassTerms,
  resolveCoverage,
  resolveGuaranteedProbability,
  resolvePaymentProbability,
  resolvePublicRisk
} from '../../companies/buyerRiskPolicy.js';
import { resolveOfferUnitCost } from '../../companies/clearancePolicy.js';
import { resolveFinancingRate } from '../../companies/contractCashflowPolicy.js';
import { composeContractPackages } from '../../companies/contractOfferComposer.js';
import { resolveCounterRejection, satisfiesCounter } from '../../companies/counterOfferPolicy.js';
import { evaluatePackage, rankPackages } from '../../companies/dealEvaluationPolicy.js';
import { buildCapacityTimeline, planProductionSchedule, subtractCommittedWork } from '../../companies/leadTimePolicy.js';
import {
  formatPriceRejectionMessage,
  resolveCategoryUtilization,
  resolveEffectiveMinContractMargin,
  resolveMinContractMarginSource,
  resolveOpportunityFactor
} from '../../companies/agent/commercialPolicy.js';
import { REJECTION_REASONS, resolveConcession, resolveReservationDiscount } from '../../companies/negotiationStrategyPolicy.js';
import { resolveWorkPoints } from '../../companies/productDesignPolicy.js';
import { createPackageBuilder, resolveMinimumAdvance } from './procurementPackageBuilder.js';

// Sastav i ocena ponude ugovora za jedan zahtev (REQ-SW-161, REQ-SW-162).
// Priprema postojece linije je cekanje u roku (needsSetup u rasporedu), ne odbitak EV.
function buildFreeTimeline(context, company, product) {
  const lines = context.lines.filter((line) => line.companyId === company.id && line.category === product.category && line.state !== 'sold');
  const committed = [...context.orders, ...(context.negotiationHolds?.holdOrders ?? [])]
    .filter((order) => order.companyId === company.id && (order.contractBatchId || order.negotiationId))
    .map((order) => {
      const orderProduct = context.productViews.find((entry) => entry.id === order.productId);
      return orderProduct?.category === product.category
        ? { dueTurn: order.dueTurn, remainingWork: Math.max(0, order.remaining * resolveWorkPoints(orderProduct) - order.carriedWork) }
        : null;
    })
    .filter(Boolean);
  return { lines, free: subtractCommittedWork(buildCapacityTimeline(lines, context.timeline.turn), committed) };
}

// Popust vladinog pregovaraca (REQ-SW-308) firma snosi: marza se ocenjuje po ceni pre popusta.
function atListPrice(pkg) {
  if (!pkg.batches.some((batch) => batch.listUnitPrice != null)) return pkg;
  const batches = pkg.batches.map((batch) => (batch.listUnitPrice != null ? { ...batch, unitPrice: batch.listUnitPrice } : batch));
  return { ...pkg, batches, totalValue: batches.reduce((sum, batch) => sum + batch.quantity * batch.unitPrice, 0) };
}

function resolveContractObligations(contracts, stateId) {
  return contracts.filter((contract) => contract.stateId === stateId && !['completed', 'cancelled'].includes(contract.status))
    .flatMap((contract) => contract.installments ?? [])
    .filter((installment) => installment.status === 'due')
    .reduce((sum, installment) => sum + Number(installment.amount || 0), 0);
}

function resolveBuyerProfile(buyer, rating, requestValue, parameters, contractObligations) {
  const effectiveRating = rating ?? createInitialRating(resolvePublicRisk({
    budget: buyer.budget, income: buyer.income, overdueObligations: buyer.obligations, contractObligations, sanctioned: buyer.marketBan, reputation: buyer.reputation
  }));
  const paymentProbability = resolveGuaranteedProbability(buyer, resolvePaymentProbability(effectiveRating));
  const coverage = resolveCoverage(requestValue, buyer.budget, buyer.income);
  const buyerClass = resolveBuyerClass(paymentProbability, coverage, parameters.buyerStrictness, { guaranteed: buyer.isUnEntity });
  return { paymentProbability, coverage, buyerClass, terms: resolveClassTerms(buyerClass, parameters.minimumAdvance) };
}

// Zajednicka priprema: profil kupca i build(discount) koji sastavlja, ocenjuje i opisuje pakete.
function prepareOffer(input) {
  const { context, company, product, buyer } = input;
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  const currentTurn = context.timeline.turn;

  if (!product.available) return { rejection: { code: 'UNAVAILABLE', message: REJECTION_REASONS.UNAVAILABLE }, ranked: [] };
  if (buyer.marketBan || buyer.blockedCategories.includes(product.category)) {
    return { rejection: { code: 'UN', message: REJECTION_REASONS.UN }, ranked: [] };
  }

  const profile = resolveBuyerProfile(buyer, input.rating, product.price * input.quantity, parameters,
    resolveContractObligations(context.contracts, buyer.id));
  const { lines, free } = buildFreeTimeline(context, company, product);
  const creditRoom = context.policy.creditEnabled ? Math.max(0, company.finance.creditLimit - company.creditDrawn) : 0;
  const ownFree = Math.max(0, Number(company.finance.freeCash || 0));
  const productionCost = Math.max(0, input.quantity - product.freeStock) * product.unitCost;
  const unitCost = resolveOfferUnitCost(product);
  const baseInput = {
    financingRate: resolveFinancingRate({ ownFree, productionCost }),
    unitCost,
    currentTurn,
    quantity: input.quantity,
    product: { baseValue: product.baseValue, marketAdjustment: product.marketAdjustment },
    governmentPriceFactor: buyer.governmentPriceFactor ?? 1,
    stock: { freeQuantity: product.freeStock, unitBaseValue: product.stockBaseValue },
    limits: { ...context.limits, floor: product.priceFloor ?? context.limits.floor },
    buyerTerms: profile.terms,
    preferredAdvance: parameters.preferredAdvance,
    loyaltyDiscount: input.isExistingCustomer ? parameters.loyaltyDiscount : 0,
    desired: input.desired ?? {},
    // needsSetup i dalje pomjera rok (cekas pripremu na postojecoj liniji); ne ulazi u EV.
    planProduction: (quantity) => (product.canProduce
      ? planProductionSchedule({ freeTimeline: free, workPoints: product.workPoints, quantity, needsSetup: product.needsSetup, currentTurn })
      : { schedule: [], unscheduled: quantity })
  };
  const flags = { newBuyer: !input.rating, idleCapacity: lines.some((line) => line.state === 'idle'), existingCustomer: input.isExistingCustomer };
  const committedWork = [...context.orders, ...(context.negotiationHolds?.holdOrders ?? [])]
    .filter((order) => order.companyId === company.id && (order.contractBatchId || order.negotiationId))
    .map((order) => {
      const orderProduct = context.productViews.find((entry) => entry.id === order.productId);
      return orderProduct?.category === product.category
        ? { dueTurn: order.dueTurn, remainingWork: Math.max(0, order.remaining * resolveWorkPoints(orderProduct) - order.carriedWork) }
        : null;
    })
    .filter(Boolean);
  const utilization = resolveCategoryUtilization(lines, committedWork, currentTurn);
  const opportunityFactor = resolveOpportunityFactor({ utilization, targetUtilization: parameters.targetUtilization });
  const marginSource = resolveMinContractMarginSource(context.parametersByCompany.get(company.id));
  const minContractMargin = resolveEffectiveMinContractMargin(parameters.minContractMargin, marginSource);
  // Linija vec postoji: priprema = cekanje u rasporedu, ne puni setupCost koji unisti marzu (PRICE).
  const evaluate = (pkg) => evaluatePackage(atListPrice(pkg), {
    paymentProbability: profile.paymentProbability, unitCost, forecast: product.forecast, freeStock: product.freeStock,
    marketPrice: product.price, currentTurn, strategicFlags: flags, strategicWeight: parameters.strategicWeight,
    minContractMargin, setupCost: 0, opportunityFactor,
    ownFree, creditRoom
  });
  const build = createPackageBuilder({ baseInput, evaluate, estimates: input.estimates, category: product.category, currentTurn });
  return { rejection: null, parameters, profile, baseInput, build, opportunityFactor, utilization, minContractMargin };
}

// input: { context, company, product (view), buyer, quantity, desired, previousDiscount, requestedDiscount,
//          rating, estimates (Map), isExistingCustomer, round }
function composeOffer(input) {
  const { context, product } = input;
  const prepared = prepareOffer(input);
  if (prepared.rejection) return prepared;
  const { parameters, profile, baseInput, build } = prepared;

  const probe = build(0);
  const reservationDiscount = probe.length > 0
    ? resolveReservationDiscount((discount) => ({ acceptable: build(discount).some((pkg) => pkg.evaluation.acceptable) }), context.limits.contractLimit)
    : 0;
  const allowedDiscount = resolveConcession({
    previousDiscount: input.previousDiscount ?? 0, requestedDiscount: input.requestedDiscount ?? 0,
    concessionRate: parameters.concessionRate, reservationDiscount
  });
  const packages = allowedDiscount > 0 ? build(allowedDiscount) : probe;
  const ranked = rankPackages(packages);

  let rejection = null;
  if (ranked.length === 0) {
    const plan = baseInput.planProduction(Math.max(0, input.quantity - product.freeStock));
    const composed = composeContractPackages({ ...baseInput, negotiatedDiscount: 0 }).length;
    let code = 'PRICE';
    if (plan.unscheduled > 0) code = 'CAPACITY';
    else if (packages.length === 0 && profile.buyerClass === 'D') code = 'BUYER_RISK';
    else if (packages.length === 0) code = composed > 0 ? 'FINANCING' : 'TERM';
    const bestRate = packages.reduce((max, pkg) => Math.max(max, Number(pkg.evaluation?.marginRate ?? -Infinity)), -Infinity);
    const message = code === 'PRICE'
      ? formatPriceRejectionMessage({
        requiredMargin: prepared.minContractMargin ?? parameters.minContractMargin,
        bestMarginRate: Number.isFinite(bestRate) ? bestRate : null
      })
      : REJECTION_REASONS[code];
    rejection = { code, message };
  }

  return { rejection, ranked, packages, profile, reservationDiscount, allowedDiscount };
}

// Kontraponuda (REQ-SW-178): trazeni parametar je obavezan; bez trazenog popusta firma prvo zadrzava raniji popust.
function composeCounterOffer(input) {
  const prepared = prepareOffer(input);
  if (prepared.rejection) return prepared;
  const { profile, build } = prepared;
  const { counter } = input;
  const fitting = (discount) => rankPackages(build(discount).filter((pkg) => satisfiesCounter(pkg, counter)));
  const discounts = counter.parameter === 'requestedDiscount' ? [counter.value] : [...new Set([Number(input.previousDiscount ?? 0), 0])];

  for (const discount of discounts) {
    const ranked = fitting(discount);
    if (ranked.length > 0) return { rejection: null, ranked, packages: ranked, profile, allowedDiscount: discount };
  }
  const maxDiscount = counter.parameter === 'requestedDiscount'
    ? resolveReservationDiscount((discount) => ({ acceptable: fitting(discount).length > 0 }), input.context.limits.contractLimit)
    : 0;
  const isAdvance = counter.parameter === 'advanceShare';
  const minimumAdvance = isAdvance
    ? resolveMinimumAdvance(build, discounts[0], { minAdvance: profile.terms.minAdvance, desired: prepared.baseInput.desired })
    : null;
  const termLimited = isAdvance && composeContractPackages({
    ...prepared.baseInput, desired: { ...prepared.baseInput.desired, advanceShare: counter.value }, negotiatedDiscount: discounts[0]
  }).some((pkg) => pkg.termAdvance);
  return { rejection: resolveCounterRejection(counter, { buyerTerms: profile.terms, maxDiscount, minimumAdvance, termLimited }), ranked: [], profile };
}

export { buildFreeTimeline, composeCounterOffer, composeOffer };
