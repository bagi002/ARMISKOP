import assert from 'node:assert/strict';
import test from 'node:test';
import { applyForcePlan } from '../../../shared/military/index.js';
import { resolveSurplus } from '../../../shared/military/generalForceSurplus.js';

// Rast iz viska novca (REQ-SW-518).
const CATEGORIES = ['small_arms', 'armored_vehicles', 'tanks', 'artillery', 'pvo', 'helicopters', 'aircraft'];
const offers = Object.fromEntries(CATEGORIES.map((category, index) => [category, { productId: index + 1, name: category, price: 100, maxQuantity: 1000 }]));
const growth = { surplusGrowth: true, surplusReserveTurns: 10, surplusMaxUnits: 6, obligations: 1000 };

function army(spendable) {
  const groups = ['infantry', 'aviation', 'air_defense'].map((unitType, index) => ({
    id: index + 1, parentId: null, type: 'unit', isDefault: false, unitType, personnel: 300, zone: 'active', counts: {}, capacity: null
  }));
  return { groups, reserveCounts: {}, pendingByCategory: {}, offers, spendable };
}

test('visak iznad sigurnosne rezerve siri plan novih jedinica do najviseg broja', () => {
  const plan = applyForcePlan(army(1e9), null, { growth });
  assert.equal(plan.forceUnits.length, 6);
  assert.equal(plan.forceGrowth, true);
});

test('bez viska iznad rezerve, bez opcije ili u zahtjevu budzeta plan ne raste', () => {
  assert.equal(applyForcePlan(army(9000), null, { growth }).forceUnits.length, 0);
  assert.equal(applyForcePlan(army(1e9), null, { growth: { ...growth, surplusGrowth: false } }).forceUnits.length, 0);
  assert.equal(applyForcePlan(army(1e9), null, { allowLead: false, growth }).forceUnits.length, 0);
});

test('plan raste samo dok ga polovina viska placa', () => {
  const small = applyForcePlan(army(10000 + 2 * 80000), null, { growth });
  assert.ok(small.forceUnits.length > 0 && small.forceUnits.length < 6);
  assert.equal(resolveSurplus(army(30000), growth), 20000);
});
