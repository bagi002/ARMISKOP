import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveModernizationQuote, resolveWeaponPrice } from '../../src/models/weaponPricingPolicy.js';
import { resolveModernizationCost, resolveModernizationGain } from '../../../frontend/src/utils/weaponModernizationCostUi.js';
import { resolveProductionStats } from '../../../shared/weapons/weaponLimits.js';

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
  assert.equal(resolveModernizationQuote({ ...stats, attack: 80, health: 140 }).unitCost, 4620);
  const aged = { ...stats, attack: 13.23456789, defense: 21.00000001, health: 53.67891234, price: 900000 };
  const quote = resolveModernizationQuote(aged);
  assert.equal(quote.unitCost, resolveWeaponPrice(quote.after) - resolveWeaponPrice(aged));
  assert.equal(quote.after.attack, 15.88148147);
  assert.ok(quote.unitCost < 900000 * 0.3);
});

// REQ-SW-1495: preko granice kategorije vaze isti penali kao za novi model, a apsolutni maksimum se ne prelazi.
test('modernization above the category limit costs as much as a new model and stops at the absolute maximum', () => {
  const atLimit = { category: 'tanks', attack: 110, defense: 120, health: 180 };
  const quote = resolveModernizationQuote(atLimit);
  assert.deepEqual([quote.after.attack, quote.after.defense, quote.after.health], [132, 144, 216]);
  const penalised = resolveWeaponPrice({ category: 'tanks', ...resolveProductionStats('tanks', quote.after) });
  assert.ok(Math.abs(quote.unitCost - (penalised - resolveWeaponPrice(atLimit))) < 1e-6);
  assert.ok(quote.unitCost > quote.beforePrice, 'zadnjih 20 % snage kosta vise od samog modela');
  const again = resolveModernizationQuote(quote.after);
  assert.deepEqual([again.hasGain, again.unitCost], [false, 0]);
  const legacy = resolveModernizationQuote({ category: 'tanks', attack: 150, defense: 100, health: 100 });
  assert.equal(legacy.after.attack, 150, 'naoruzanje iz starih partija ne gubi snagu');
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

test('modernization modal shows the real gain per stat and blocks a weapon at the maximum', () => {
  const gain = resolveModernizationGain({ category: 'tanks', baseAttack: 100, baseDefense: 100, baseHealth: 150 });
  assert.equal(gain.label, 'Napad 100 → 120 · Odbrana 100 → 120 · Zdravlje 150 → 180');
  assert.deepEqual([gain.hasGain, gain.isOverLimit], [true, true]);
  assert.equal(resolveModernizationGain({ category: 'tanks', baseAttack: 132, baseDefense: 144, baseHealth: 216 }).hasGain, false);
  assert.equal(resolveModernizationGain({ isHoldingAggregated: true }), null);
});
