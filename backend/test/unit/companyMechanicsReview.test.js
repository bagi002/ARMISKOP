import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePublicRisk } from '../../src/companies/buyerRiskPolicy.js';
import { composeContractPackages } from '../../src/companies/contractOfferComposer.js';
import { resolveCounterRejection } from '../../src/companies/counterOfferPolicy.js';
import { evaluatePackage } from '../../src/companies/dealEvaluationPolicy.js';
import { resolveContractDemand } from '../../src/companies/demandForecastPolicy.js';
import { compactSchedule, planProductionSchedule } from '../../src/companies/leadTimePolicy.js';
import { resolvePriceLimits } from '../../src/companies/marketPricePolicy.js';

function compose({ quantity = 28, stock = 0, unitCost = 700, terms = {}, desired = {}, capacity = Array(12).fill(30) } = {}) {
  return composeContractPackages({
    currentTurn: 10, quantity, unitCost, product: { baseValue: 1000, marketAdjustment: 0 }, stock: { freeQuantity: stock, unitBaseValue: 1000 },
    limits: resolvePriceLimits({}), buyerTerms: { minAdvance: 0.5, maxInstallments: 2, maxTermTurns: 4, prepayOnly: false, ...terms },
    preferredAdvance: 0.3, loyaltyDiscount: 0, negotiatedDiscount: 0, financingRate: 0.005, desired,
    planProduction: (units) => planProductionSchedule({ freeTimeline: capacity, quantity: units, workPoints: 10, currentTurn: 10 })
  });
}

test('REQ-SW-192 contract demand is spread over turns from signing to last batch', () => {
  const events = [{ productId: 1, eventType: 'order', contractId: 5, quantity: 30, turn: 10 }];
  const contracts = [{ id: 5, batches: [{ dueTurn: 12 }, { dueTurn: 19 }] }];
  assert.equal(resolveContractDemand({ events, contracts, productId: 1, period: 10 }), 3);
  assert.equal(resolveContractDemand({ events, contracts, productId: 1, period: 19 }), 3);
  assert.equal(resolveContractDemand({ events, contracts, productId: 1, period: 20 }), 0);
  const closed = [...events, { productId: 1, eventType: 'delivery', contractId: 5, quantity: 8, turn: 13 }];
  assert.equal(resolveContractDemand({ events: closed, contracts: [], productId: 1, period: 11 }), 2);
});

test('REQ-SW-193 schedule is grouped into balanced batches delivered when finished', () => {
  const schedule = [3, 3, 3, 3, 3, 3, 3, 3, 4].map((quantity, index) => ({ turn: 17 + index, quantity }));
  const batches = compactSchedule(schedule, 4);
  assert.equal(batches.length, 4);
  assert.equal(batches.reduce((sum, batch) => sum + batch.quantity, 0), 28);
  assert.ok(Math.max(...batches.map((batch) => batch.quantity)) <= 9);
  assert.equal(batches[batches.length - 1].turn, 25);
});

test('REQ-SW-194 spending the budget is not a liquidity risk; unpaid installments are', () => {
  assert.equal(resolvePublicRisk({ budget: 358000, income: 964000, overdueObligations: 0, sanctioned: false }), 0);
  assert.ok(resolvePublicRisk({ budget: 100, income: 100, overdueObligations: 0, contractObligations: 1000, sanctioned: false }) > 0.1);
});

test('REQ-SW-195 batches beyond the credit term raise the advance to cover production cost instead of forcing prepayment', () => {
  const packages = compose({ desired: { advanceShare: 0.6 } });
  const standard = packages.find((pkg) => pkg.key === 'mixed_standard');
  assert.ok(standard, 'mixed_standard ostaje dostupan');
  assert.ok(standard.advanceShare >= 0.7 && standard.advanceShare < 1);
  assert.equal(standard.termAdvance, standard.advanceShare);
  assert.ok(packages.some((pkg) => pkg.key === 'mixed_prepaid'));
  const within = compose({ quantity: 6, desired: { advanceShare: 0.6 } }).find((pkg) => pkg.key === 'mixed_standard');
  assert.equal(within.advanceShare, 0.6);
  assert.equal(within.termAdvance, undefined);
});

test('REQ-SW-195 counter rejection names the credit term, not financing', () => {
  const rejection = resolveCounterRejection({ parameter: 'advanceShare', value: 0.6 }, {
    buyerTerms: { minAdvance: 0.5, maxTermTurns: 4 }, minimumAdvance: 0.75, termLimited: true
  });
  assert.equal(rejection.code, 'TERM_ADVANCE');
  assert.match(rejection.message, /kreditni rok/);
  assert.match(rejection.message, /75%/);
});

test('REQ-SW-197 stock batches contribute margin, not full price', () => {
  const pkg = { key: 'stock_now', advanceShare: 1, totalValue: 2000, lastDeliveryTurn: 10, payments: [{ dueTurn: 10, amount: 2000 }],
    batches: [{ quantity: 2, unitPrice: 1000, fromStock: true, atSigning: true }] };
  const evaluation = evaluatePackage(pkg, { unitCost: 700, currentTurn: 10, paymentProbability: 0.7, marketPrice: 1000 });
  assert.equal(Math.round(evaluation.parts.margin), 600);
  assert.ok(evaluation.marginRate < 0.35);
});
