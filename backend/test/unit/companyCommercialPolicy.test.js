import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LEARNED_MARGIN_CEILING,
  clampLearnedContractMargin,
  formatPriceRejectionMessage,
  resolveEffectiveMinContractMargin,
  resolveOpportunityFactor
} from '../../src/companies/agent/commercialPolicy.js';
import { evaluatePackage } from '../../src/companies/dealEvaluationPolicy.js';
import { buildExperimentCandidates } from '../../src/companies/agent/policyExperimentPolicy.js';

test('learned margin ceiling clamps agent learning at 15%', () => {
  assert.equal(LEARNED_MARGIN_CEILING, 0.15);
  assert.equal(clampLearnedContractMargin(0.24), 0.15);
  assert.equal(clampLearnedContractMargin(0.1), 0.1);
  assert.equal(resolveEffectiveMinContractMargin(0.31, 'learning'), 0.15);
  assert.equal(resolveEffectiveMinContractMargin(0.31, 'experiment'), 0.15);
  assert.equal(resolveEffectiveMinContractMargin(0.31, 'gm'), 0.31);
});

test('opportunity factor falls when utilization is below target', () => {
  assert.equal(resolveOpportunityFactor({ utilization: 0.85, targetUtilization: 0.85 }), 1);
  assert.ok(resolveOpportunityFactor({ utilization: 0.4, targetUtilization: 0.85 }) < 1);
  assert.ok(resolveOpportunityFactor({ utilization: 0, targetUtilization: 0.85 }) >= 0.25);
});

test('PRICE message includes required and best EV rates', () => {
  const message = formatPriceRejectionMessage({ requiredMargin: 0.24, bestMarginRate: 0.14 });
  assert.match(message, /24%/);
  assert.match(message, /14%/);
});

test('tempered opportunity can keep EV above soft margin floor', () => {
  const pkg = {
    key: 'production',
    advanceShare: 1,
    totalValue: 51520,
    lastDeliveryTurn: 49,
    requestedQuantity: 8,
    batches: [{ quantity: 8, unitPrice: 6440, atSigning: true, fromStock: false }],
    payments: [{ dueTurn: 47, amount: 51520, kind: 'signing' }]
  };
  const base = {
    paymentProbability: 0.8,
    unitCost: 4687,
    marketPrice: 6444,
    currentTurn: 47,
    forecast: 6.426,
    freeStock: 0,
    minContractMargin: 0.15,
    ownFree: 900000,
    creditRoom: 0,
    setupCost: 0
  };
  const full = evaluatePackage(pkg, { ...base, opportunityFactor: 1 });
  const soft = evaluatePackage(pkg, { ...base, opportunityFactor: 0.35 });
  assert.ok(full.marginRate < 0.15 || soft.acceptable, 'niska iskoriscenost treba da olaksa prihvat');
  assert.ok(soft.parts.opportunity < full.parts.opportunity);
  assert.ok(soft.marginRate > full.marginRate);
});

test('experiments do not offer minContractMargin above learned ceiling', () => {
  const rows = [
    { key: 'minContractMargin', value: 0.15, source: 'learning', updatedTurn: 1, cooldownUntil: null },
    { key: 'priceAggressiveness', value: 0, source: 'initial', updatedTurn: 0, cooldownUntil: null },
    { key: 'minNewProductionMargin', value: 0.1, source: 'initial', updatedTurn: 0, cooldownUntil: null }
  ];
  const candidates = buildExperimentCandidates(rows, 'profit', 10, []);
  const margin = candidates.find((entry) => entry.key === 'minContractMargin');
  if (margin) {
    assert.ok(margin.allowedValues.every((value) => value <= LEARNED_MARGIN_CEILING + 1e-9));
  }
  assert.ok(candidates.some((entry) => entry.key === 'priceAggressiveness'));
});
