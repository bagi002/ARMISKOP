import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveModernizationQuote, resolveWeaponPrice } from '../../src/models/weaponPricingPolicy.js';
import { resolveModernizationCost } from '../../../frontend/src/utils/weaponModernizationCostUi.js';

const stats = { category: 'tanks', attack: 100, defense: 80, health: 200 };

test('fixed weights and category factors apply without price floors, caps or historical factors', () => {
  for (const category of ['tanks', 'artillery', 'armored_vehicles']) {
    assert.equal(resolveWeaponPrice({ ...stats, category, price: 1, soldCopies: 500 }), 28200);
  }
  for (const category of ['aircraft', 'helicopters', 'pvo']) {
    assert.equal(resolveWeaponPrice({ ...stats, category }), 42300);
  }
  assert.equal(resolveWeaponPrice({ ...stats, attack: 0.001, defense: 0.002, health: 0.003 }), 0.435);
  assert.throws(() => resolveWeaponPrice({ ...stats, category: 'unknown' }));
  assert.throws(() => resolveWeaponPrice({ ...stats, health: Infinity }));
  assert.throws(() => resolveWeaponPrice({ ...stats, attack: -1 }));
});

test('modernization costs exactly the increase in current value, including aged fractional stats', () => {
  assert.equal(resolveModernizationQuote(stats).unitCost, 5640);
  const aged = { ...stats, attack: 13.23456789, defense: 21.00000001, health: 53.67891234, price: 900000 };
  const quote = resolveModernizationQuote(aged);
  assert.equal(quote.unitCost, resolveWeaponPrice(quote.after) - resolveWeaponPrice(aged));
  assert.equal(quote.after.attack, 15.88148147);
  assert.ok(quote.unitCost < 900000 * 0.3);
});

test('holding UI costs follow the exact source allocation and fail closed on missing quote', () => {
  const stack = { isHoldingAggregated: true, sourceStacks: [
    { id: 2, groupId: 2, quantity: 4, price: 1, modernizationUnitCost: 200 },
    { id: 1, groupId: 1, quantity: 2, price: 999999, modernizationUnitCost: 100 }
  ] };
  assert.equal(resolveModernizationCost(stack, 3), 400);
  assert.equal(resolveModernizationCost({ modernizationUnitCost: 17.5 }, 4), 70);
  assert.throws(() => resolveModernizationCost({ price: 100 }, 1), /Cijena modernizacije/);
  assert.throws(() => resolveModernizationCost(stack, 8), /iznos/);
});
