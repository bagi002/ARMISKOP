import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildContractCashflow,
  isFinanceable,
  listAdvanceFloors,
  resolveAdvanceAdjustment,
  resolveFinancingCost,
  resolveFinancingRate
} from '../../src/companies/contractCashflowPolicy.js';
import { evaluatePackage } from '../../src/companies/dealEvaluationPolicy.js';
import { resolveCounterRejection } from '../../src/companies/counterOfferPolicy.js';

// Ugovor 1000 u dve serije po 5 kom (cena 100, trosak 70), rokovi za 3 i 6 poteza.
function contract(advanceShare) {
  const batches = [
    { seq: 1, dueTurn: 13, quantity: 5, unitPrice: 100, fromStock: false, atSigning: false },
    { seq: 2, dueTurn: 16, quantity: 5, unitPrice: 100, fromStock: false, atSigning: false }
  ];
  const payments = [
    { dueTurn: 10, amount: 1000 * advanceShare, kind: 'signing' },
    ...(advanceShare < 1 ? [{ dueTurn: 13, amount: 500 * (1 - advanceShare) }, { dueTurn: 16, amount: 500 * (1 - advanceShare) }] : [])
  ];
  return { key: 'mixed_standard', advanceShare, batches, payments, totalValue: 1000, lastDeliveryTurn: 16 };
}

test('cashflow: production cost one turn before due, payments at signing and due turn', () => {
  const low = buildContractCashflow(contract(0.1), { currentTurn: 10, unitCost: 70 });
  assert.equal(low.peakNeed, 350 - 100);
  const prepaid = buildContractCashflow(contract(1), { currentTurn: 10, unitCost: 70 });
  assert.equal(prepaid.peakNeed, 0);
  assert.deepEqual(prepaid.deficits, []);
});

test('financing cost uses own money first, then credit interest', () => {
  const deficits = [{ deficit: 300, turns: 2 }];
  assert.ok(Math.abs(resolveFinancingCost(deficits, 1000) - 300 * 2 * 0.005) < 1e-9);
  assert.ok(Math.abs(resolveFinancingCost(deficits, 100) - 2 * (100 * 0.005 + 200 * 0.02)) < 1e-9);
  assert.equal(isFinanceable(300, { ownFree: 100, creditRoom: 150 }), false);
  assert.equal(isFinanceable(250, { ownFree: 100, creditRoom: 150 }), true);
});

test('advance adjustment follows real financing value and is capped', () => {
  assert.equal(resolveAdvanceAdjustment({ advanceShare: 0.3, turnsToDue: 6, financingRate: 0.02 }), 0);
  assert.equal(resolveAdvanceAdjustment({ advanceShare: 1, turnsToDue: 2, financingRate: 0.02 }), -0.028);
  assert.equal(resolveAdvanceAdjustment({ advanceShare: 1, turnsToDue: 10, financingRate: 0.02 }), -0.08);
  assert.equal(resolveAdvanceAdjustment({ advanceShare: 0.1, turnsToDue: 6, financingRate: 0.02 }), 0.024);
  assert.equal(resolveFinancingRate({ ownFree: 1000, productionCost: 700 }), 0.005);
  assert.equal(resolveFinancingRate({ ownFree: 100, productionCost: 700 }), 0.02);
  assert.equal(listAdvanceFloors().length, 21);
});

test('deal value: advance is certain money, financing reduces EV and unfinanceable package is not acceptable', () => {
  const base = { paymentProbability: 0.8, unitCost: 70, currentTurn: 10, minContractMargin: 0.05, creditRoom: 0 };
  const low = evaluatePackage(contract(0.1), { ...base, ownFree: 0 });
  const high = evaluatePackage(contract(0.6), { ...base, ownFree: 1000 });
  assert.equal(low.financeable, false);
  assert.equal(low.acceptable, false);
  assert.ok(high.financeable);
  assert.ok(high.parts.margin > evaluatePackage(contract(0.1), { ...base, ownFree: 1000 }).parts.margin, 'veci avans = sigurnija naplata');
  assert.ok(evaluatePackage(contract(0.1), { ...base, ownFree: 1000 }).parts.financing > high.parts.financing);
});

test('counter with too low advance explains the minimum advance the company can finance', () => {
  const rejection = resolveCounterRejection({ parameter: 'advanceShare', value: 0.1 }, { buyerTerms: { minAdvance: 0 }, minimumAdvance: 0.25 });
  assert.equal(rejection.code, 'FINANCING');
  assert.match(rejection.message, /najmanje 25%/);
});
