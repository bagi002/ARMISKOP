import assert from 'node:assert/strict';
import test from 'node:test';
import { composeContractPackages } from '../../src/companies/contractOfferComposer.js';
import { rankPackages } from '../../src/companies/dealEvaluationPolicy.js';
import { summarizeDemandSignals } from '../../src/companies/demandSignalPolicy.js';
import { resolvePriceLimits } from '../../src/companies/marketPricePolicy.js';
import { planProductionSchedule } from '../../src/companies/leadTimePolicy.js';
import { scaleHoldingDistribution } from '../../src/companies/contractAllocationPolicy.js';

function packages({ quantity = 20, stock = 4, deadline = 11, capacity = [40, 40, 40, 40], terms = {} } = {}) {
  return composeContractPackages({
    currentTurn: 10, quantity, product: { baseValue: 1000, marketAdjustment: 0 }, stock: { freeQuantity: stock, unitBaseValue: 1000 },
    limits: resolvePriceLimits({}), buyerTerms: { minAdvance: 0.3, maxInstallments: 4, maxTermTurns: 12, ...terms },
    preferredAdvance: 0.3, loyaltyDiscount: 0, negotiatedDiscount: 0, desired: { deliveryByTurn: deadline },
    planProduction: (units) => planProductionSchedule({ freeTimeline: capacity, quantity: units, workPoints: 10, currentTurn: 10 })
  });
}

function scored(input) {
  return input.map((pkg, index) => ({ ...pkg, evaluation: { acceptable: true }, score: 10000 - index * 100 }));
}

test('short deadline preserves partial quantity on time and full quantity later among three offers', () => {
  const offers = rankPackages(scored(packages()));
  assert.ok(offers.length <= 3);
  const partial = offers.find((pkg) => pkg.key === 'partial_by_deadline');
  assert.equal(partial.quantity, 8);
  assert.equal(partial.lastDeliveryTurn, 11);
  assert.ok(offers.some((pkg) => pkg.quantity === 20 && pkg.lastDeliveryTurn === 14));
  for (const offer of offers) {
    assert.equal(offer.payments.reduce((sum, payment) => sum + payment.amount, 0), offer.totalValue);
    assert.equal(offer.batches.reduce((sum, batch) => sum + batch.quantity, 0), offer.quantity);
  }
});

test('request exceeding the whole planning horizon retains stock and feasible partial production', () => {
  const offers = rankPackages(scored(packages({ quantity: 5000 })));
  assert.ok(offers.some((pkg) => pkg.quantity === 8 && pkg.lastDeliveryTurn <= 11));
  assert.ok(offers.some((pkg) => pkg.quantity === 20));
  assert.ok(offers.every((pkg) => pkg.quantity <= 20));
});

test('stopped production still offers stock independently; no invented delivery without any supply', () => {
  const offers = packages({ capacity: [], deadline: 11 });
  assert.ok(offers.some((pkg) => pkg.key === 'stock_now' && pkg.quantity === 4));
  assert.ok(offers.every((pkg) => pkg.batches.every((batch) => batch.fromStock)));
  assert.deepEqual(packages({ capacity: [], stock: 0 }), []);
});

test('empty stock and impossible deadline still produce an alternative at the first feasible turn', () => {
  const offers = rankPackages(scored(packages({ stock: 0, capacity: [0, 0, 40, 40] })));
  assert.ok(offers.length > 0);
  assert.ok(offers.every((pkg) => pkg.firstDeliveryTurn >= 13));
  assert.ok(offers.every((pkg) => pkg.quantity <= 8));
});

test('credit term cannot block a fully prepaid future delivery; past deadline is never claimed as met', () => {
  const offers = packages({ stock: 0, quantity: 16, deadline: 9, terms: { prepayOnly: true, maxInstallments: 0, maxTermTurns: 2 } });
  assert.ok(offers.some((pkg) => pkg.quantity === 16 && pkg.advanceShare === 1 && pkg.lastDeliveryTurn === 14));
  assert.ok(!offers.some((pkg) => pkg.key === 'partial_by_deadline'));
});

test('private demand is bounded, deduplicated by buyer and turn, and expires after four turns', () => {
  const product = { id: 1, forecast: 0, unitsPerTurn: 8 };
  const signals = [
    { productId: 1, stateId: 2, turn: 10, shortfall: 400 },
    { productId: 1, stateId: 2, turn: 10, shortfall: 500 },
    { productId: 2, stateId: 2, turn: 10, shortfall: 9999 }
  ];
  assert.deepEqual(summarizeDemandSignals(signals, product, 10), { unmetDemand4: 500, demandSignalCount: 1, demandBoost: 8 });
  assert.equal(summarizeDemandSignals(signals, product, 14).demandBoost, 0);
  assert.equal(summarizeDemandSignals(signals, { ...product, id: 3 }, 10).demandBoost, 0);
});

test('signing a partial quantity preserves proportional manual allocation with integer totals', () => {
  const original = [{ groupId: 1, quantity: 60 }, { groupId: 2, quantity: 40 }];
  assert.deepEqual(scaleHoldingDistribution(original, 7), [{ groupId: 1, quantity: 4 }, { groupId: 2, quantity: 3 }]);
  assert.equal(original[0].quantity, 60);
  assert.equal(scaleHoldingDistribution(null, 7), null);
});

test('vladin popust snizava cenu kupcu, a firma pamti cenu pre popusta za ocenu marze (REQ-SW-497)', () => {
  const base = packages({ quantity: 4, stock: 4 });
  const reduced = composeContractPackages({ ...packagesInput(), governmentPriceFactor: 0.9 });
  const batch = reduced[0].batches[0];
  assert.equal(batch.listUnitPrice, base[0].batches[0].unitPrice);
  assert.ok(batch.unitPrice < batch.listUnitPrice);
});

function packagesInput() {
  return {
    currentTurn: 10, quantity: 4, product: { baseValue: 1000, marketAdjustment: 0 }, stock: { freeQuantity: 4, unitBaseValue: 1000 },
    limits: resolvePriceLimits({}), buyerTerms: { minAdvance: 0.3, maxInstallments: 4, maxTermTurns: 12 },
    preferredAdvance: 0.3, loyaltyDiscount: 0, negotiatedDiscount: 0, desired: { deliveryByTurn: 11 },
    planProduction: () => ({ schedule: [], unscheduled: 0 })
  };
}
