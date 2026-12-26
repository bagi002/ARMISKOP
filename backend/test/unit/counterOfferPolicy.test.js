import assert from 'node:assert/strict';
import test from 'node:test';
import { applyCounter, formatCounter, formatTurnDistance, resolveCounterRejection, satisfiesCounter } from '../../src/companies/counterOfferPolicy.js';

const pkg = (overrides = {}) => ({
  quantity: 10, advanceShare: 0.3, lastDeliveryTurn: 6,
  batches: [{ dueTurn: 4, quantity: 5 }, { dueTurn: 6, quantity: 5 }], ...overrides
});

test('counter changes exactly one parameter and keeps the other wishes', () => {
  const negotiation = { quantity: 10, desired: { advanceShare: 0.3, deliveryByTurn: 8 } };
  assert.deepEqual(applyCounter(negotiation, { parameter: 'quantity', value: 20 }), { quantity: 20, desired: negotiation.desired });
  assert.deepEqual(applyCounter(negotiation, { parameter: 'deliveryByTurn', value: 5 }), { quantity: 10, desired: { advanceShare: 0.3, deliveryByTurn: 5 } });
});

test('only packages that meet the requested parameter satisfy the counter', () => {
  assert.ok(satisfiesCounter(pkg(), { parameter: 'quantity', value: 10 }));
  assert.ok(!satisfiesCounter(pkg({ quantity: 8 }), { parameter: 'quantity', value: 10 }));
  assert.ok(satisfiesCounter(pkg(), { parameter: 'advanceShare', value: 0.3 }));
  assert.ok(!satisfiesCounter(pkg({ advanceShare: 1 }), { parameter: 'advanceShare', value: 0.3 }));
  assert.ok(satisfiesCounter(pkg(), { parameter: 'deliveryByTurn', value: 6 }));
  assert.ok(!satisfiesCounter(pkg(), { parameter: 'deliveryByTurn', value: 5 }));
  assert.ok(!satisfiesCounter(pkg(), { parameter: 'scheduleKind', value: 'all_at_once' }));
  assert.ok(satisfiesCounter(pkg({ batches: [{ dueTurn: 6, quantity: 10 }] }), { parameter: 'scheduleKind', value: 'all_at_once' }));
});

test('rejection explains the coded reason, including buyer minimum advance and maximum discount', () => {
  const terms = { minAdvance: 0.3, prepayOnly: false };
  assert.equal(resolveCounterRejection({ parameter: 'advanceShare', value: 0.1 }, { buyerTerms: terms }).code, 'ADVANCE');
  assert.equal(resolveCounterRejection({ parameter: 'advanceShare', value: 0.5 }, { buyerTerms: { prepayOnly: true } }).code, 'BUYER_RISK');
  const discount = resolveCounterRejection({ parameter: 'requestedDiscount', value: 0.1 }, { buyerTerms: terms, maxDiscount: 0.035 });
  assert.equal(discount.code, 'PRICE');
  assert.match(discount.message, /3.5%/);
  assert.equal(resolveCounterRejection({ parameter: 'quantity', value: 99 }, { buyerTerms: terms }).code, 'CAPACITY');
  assert.equal(formatCounter({ parameter: 'advanceShare', value: 0.25 }), 'Avans 25%');
});

test('delivery deadline is shown as distance from the current turn, not as a turn number', () => {
  assert.equal(formatCounter({ parameter: 'deliveryByTurn', value: 7 }, 5), 'Rok isporuke za 2 poteza');
  assert.equal(formatTurnDistance(6, 5), 'za 1 potez');
  assert.equal(formatTurnDistance(16, 5), 'za 11 poteza');
  assert.equal(formatTurnDistance(26, 5), 'za 21 potez');
  assert.equal(formatTurnDistance(5, 5), 'ovaj potez');
  assert.equal(formatTurnDistance(3, 5), 'prije 2 poteza');
});
