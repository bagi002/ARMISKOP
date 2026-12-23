import { FINANCING_RULES, STOCK_RESERVATION_MAX_TURNS } from './companyConstants.js';
import { resolveBatchPricing, resolveContractTerms } from './contractPricingPolicy.js';
import { compactSchedule } from './leadTimePolicy.js';

// Sastav paketa ugovora iz zalihe i kapaciteta (plan 7.4). Nijedan paket ne rezervise robu pre potpisa.
const PACKAGE_LABELS = Object.freeze({
  stock_now: 'Sve odmah sa stanja',
  stock_reserve: 'Rezervacija sa stanja',
  mixed_standard: 'Sa stanja + serije po rasporedu',
  mixed_prepaid: 'Sa stanja + serije, 100% unaprijed',
  production_delayed: 'Serije potez kasnije',
  all_at_once: 'Sve odjednom',
  partial_by_deadline: 'Djelimično do traženog roka',
  available_capacity: 'Dostupna količina po rasporedu'
});
const DELIVERY_BATCHES_MAX = 4;
const ADVANCE_STEP = FINANCING_RULES.advanceStep;

function priceBatch(input, batch, termsInput) {
  const terms = resolveContractTerms({
    ...termsInput, turnsToDue: batch.dueTurn - input.currentTurn, financingRate: input.financingRate, contractLimit: input.limits.contractLimit
  });
  const baseValue = batch.fromStock ? input.stock.unitBaseValue : input.product.baseValue;
  const pricing = resolveBatchPricing(baseValue, input.product.marketAdjustment, terms, input.limits);
  // Pregovarac nabavke u vladi kupca (REQ-SW-308): faktor < 1 snizava jedinicnu cenu.
  const factor = input.governmentPriceFactor ?? 1;
  if (factor === 1) return { ...batch, ...pricing };
  return {
    ...batch, ...pricing, unitPrice: Math.round(pricing.unitPrice * factor * 100) / 100,
    listUnitPrice: pricing.unitPrice, governmentPriceFactor: factor
  };
}

// Placanje: deo sa stanja pri potpisu u celosti, avans na ostalo, rate = vrednost serije * (1 - avans) u roku serije.
function buildPayments(batches, advanceShare, currentTurn) {
  let signing = 0;
  const installments = new Map();

  for (const batch of batches) {
    const value = batch.quantity * batch.unitPrice;
    if (batch.atSigning) {
      signing += value;
      continue;
    }
    signing += value * advanceShare;
    const rest = value * (1 - advanceShare);
    if (rest > 0.005) installments.set(batch.dueTurn, (installments.get(batch.dueTurn) ?? 0) + rest);
  }

  const payments = [{ seq: 0, dueTurn: currentTurn, amount: signing, kind: 'signing' }];
  [...installments.entries()].sort((left, right) => left[0] - right[0])
    .forEach(([dueTurn, amount], index) => payments.push({ seq: index + 1, dueTurn, amount, kind: 'installment' }));
  return payments;
}

function finalizePackage(input, key, batches, advanceShare) {
  const numbered = batches.map((batch, index) => ({ ...batch, seq: index + 1 }));
  const payments = buildPayments(numbered, advanceShare, input.currentTurn);
  const totalValue = numbered.reduce((sum, batch) => sum + batch.quantity * batch.unitPrice, 0);
  return {
    key,
    label: PACKAGE_LABELS[key],
    quantity: numbered.reduce((sum, batch) => sum + batch.quantity, 0),
    requestedQuantity: input.quantity,
    requestedDeliveryTurn: input.desired?.deliveryByTurn ?? null,
    advanceShare,
    batches: numbered,
    payments,
    totalValue,
    payNow: payments[0].amount,
    firstDeliveryTurn: numbered[0]?.dueTurn ?? null,
    lastDeliveryTurn: numbered[numbered.length - 1]?.dueTurn ?? null
  };
}

function productionBatches(input, schedule, advanceShare, delayTurns) {
  return compactSchedule(schedule, DELIVERY_BATCHES_MAX).map((entry) => priceBatch(input,
    { dueTurn: entry.turn + delayTurns, quantity: entry.quantity, fromStock: false, atSigning: false },
    { delayTurns, advanceShare, loyaltyDiscount: input.loyaltyDiscount, negotiatedDiscount: input.negotiatedDiscount }));
}

// Serije van kreditnog roka klase traze avans koji pokriva njihov trosak proizvodnje (REQ-SW-195).
// Bez poznatog troska komada takve serije se nude samo uz 100% unaprijed.
function resolveTermAdvance(input, batches) {
  const outside = batches.filter((batch) => !batch.fromStock && batch.dueTurn - input.currentTurn > input.buyerTerms.maxTermTurns);
  if (outside.length === 0) return 0;
  const unitCost = Number(input.unitCost || 0);
  if (unitCost <= 0) return 1;
  const share = Math.max(...outside.map((batch) => unitCost / Math.max(0.01, batch.unitPrice)));
  return Math.min(1, Math.ceil(share / ADVANCE_STEP - 1e-9) * ADVANCE_STEP);
}

// Paket iz proizvodnje uz avans koji ispunjava i kreditni rok; termAdvance oznacava podizanje zbog roka.
// Visi avans snizava cenu, pa se uslov proverava ponovo dok se avans ne ustali.
function termPackage(input, key, head, build, advance) {
  let share = advance;
  let batches = build(share);
  for (let step = 0; step < 4; step += 1) {
    const required = resolveTermAdvance(input, batches);
    if (required <= share + 1e-9) break;
    share = Number(Math.min(1, required).toFixed(2));
    batches = build(share);
  }
  const pkg = finalizePackage(input, key, [...head, ...batches], share);
  return share > advance + 1e-9 ? { ...pkg, termAdvance: share } : pkg;
}

function composeContractPackages(input) {
  const packages = [];
  const quantity = Number(input.quantity);
  const free = Math.max(0, Number(input.stock.freeQuantity || 0));
  const stockPart = Math.min(free, quantity);
  const productionPart = quantity - stockPart;
  // advanceFloor: najmanji avans uz koji firma moze finansirati proizvodnju (REQ-SW-191).
  const advance = input.buyerTerms.prepayOnly ? 1
    : Math.min(1, Math.max(input.buyerTerms.minAdvance, Number(input.advanceFloor ?? 0), Number(input.desired?.advanceShare ?? input.preferredAdvance)));
  const discountTerms = { loyaltyDiscount: input.loyaltyDiscount, negotiatedDiscount: input.negotiatedDiscount };
  const stockBatch = (dueTurn, atSigning, reservationTurns = 0) => priceBatch(input,
    { dueTurn, quantity: stockPart, fromStock: true, atSigning }, { fromStock: true, reservationTurns, ...discountTerms });

  if (productionPart === 0) {
    packages.push(finalizePackage(input, 'stock_now', [stockBatch(input.currentTurn, true)], 1));
    if (!input.buyerTerms.prepayOnly) {
      const reserveAdvance = Math.max(0.3, advance);
      packages.push(finalizePackage(input, 'stock_reserve', [stockBatch(input.currentTurn + 1, false, 1)], reserveAdvance));
    }
    return packages;
  }

  const head = stockPart > 0 ? [stockBatch(input.currentTurn, true)] : [];
  if (head.length) packages.push(finalizePackage(input, 'stock_now', head, 1));
  const standard = input.planProduction(productionPart, 0);
  const complete = Number(standard.unscheduled) === 0;
  const standardBatches = productionBatches(input, standard.schedule, advance, 0);
  // Paket sa avansom ispod 100% (i kad ga rok podigne); 100% je posebna varijanta mixed_prepaid.
  const pushTermPackage = (key, build) => {
    const pkg = termPackage(input, key, head, build, advance);
    if (pkg.advanceShare < 0.999 || advance >= 0.999) packages.push(pkg);
  };
  if (standardBatches.length) {
    pushTermPackage(complete ? 'mixed_standard' : 'available_capacity', (share) => productionBatches(input, standard.schedule, share, 0));
    packages.push(finalizePackage(input, 'mixed_prepaid', [...head, ...productionBatches(input, standard.schedule, 1, 0)], 1));
  }

  if (complete && standardBatches.length) {
    pushTermPackage('production_delayed', (share) => productionBatches(input, standard.schedule, share, 1));
  }

  const lastTurn = standard.schedule[standard.schedule.length - 1]?.turn;
  if (complete && stockPart === 0 && standard.schedule.length > 1 && input.desired?.scheduleKind === 'all_at_once') {
    pushTermPackage('all_at_once', (share) => [priceBatch(input, { dueTurn: lastTurn, quantity: productionPart, fromStock: false, atSigning: false },
      { advanceShare: share, ...discountTerms })]);
  }

  const deadline = input.desired?.deliveryByTurn;
  if (deadline != null && deadline >= input.currentTurn && (!complete || lastTurn > deadline)) {
    const early = standard.schedule.filter((entry) => entry.turn <= deadline);
    if (early.length > 0 || stockPart > 0) {
      packages.push(termPackage(input, 'partial_by_deadline', head, (share) => productionBatches(input, early, share, 0), advance));
    }
  }

  return packages.filter((pkg) => pkg.quantity > 0);
}

export { PACKAGE_LABELS, STOCK_RESERVATION_MAX_TURNS, buildPayments, composeContractPackages };
