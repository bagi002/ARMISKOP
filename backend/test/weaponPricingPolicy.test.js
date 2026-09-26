import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveModernizationQuote, resolveWeaponPrice } from '../src/models/weaponPricingPolicy.js';
import { createMarketBotWeapon } from '../src/models/marketBotCatalogModel.js';
import { marketBotFamiliesByCategory } from '../src/models/marketBotCatalog/index.js';
import { createLearnedWeaponSuccessor } from '../src/models/marketBotLearningModel.js';
import { resolveModernizationCost } from '../../frontend/src/utils/weaponModernizationCostUi.js';

const stats = { category: 'tanks', attack: 100, defense: 80, health: 200 };

test('fixed weights and category factors apply without price floors, caps or historical factors', () => {
  for (const category of ['tanks', 'artillery', 'armored_vehicles']) {
    assert.equal(resolveWeaponPrice({ ...stats, category, price: 1, soldCopies: 500 }), 9400);
  }
  for (const category of ['aircraft', 'helicopters', 'pvo']) {
    assert.equal(resolveWeaponPrice({ ...stats, category }), 14100);
  }
  assert.equal(resolveWeaponPrice({ ...stats, attack: 0.001, defense: 0.002, health: 0.003 }), 0.14500000000000002);
  assert.throws(() => resolveWeaponPrice({ ...stats, category: 'unknown' }));
  assert.throws(() => resolveWeaponPrice({ ...stats, health: Infinity }));
  assert.throws(() => resolveWeaponPrice({ ...stats, attack: -1 }));
});

test('modernization costs exactly the increase in current value, including aged fractional stats', () => {
  assert.equal(resolveModernizationQuote(stats).unitCost, 1880);
  const aged = { ...stats, attack: 13.23456789, defense: 21.00000001, health: 53.67891234, price: 900000 };
  const quote = resolveModernizationQuote(aged);
  assert.equal(quote.unitCost, resolveWeaponPrice(quote.after) - resolveWeaponPrice(aged));
  assert.equal(quote.after.attack, 15.88148147);
  assert.ok(quote.unitCost < 900000 * 0.3);
});

test('catalogue and learned generators price final stats after HELTH balancing', () => {
  for (const [category, families] of Object.entries(marketBotFamiliesByCategory)) {
    for (const family of families) {
      family.variants.forEach((_, index) => {
        const weapon = createMarketBotWeapon(category, family.key, index);
        assert.equal(weapon.price, resolveWeaponPrice(weapon));
      });
    }
  }
  const template = { ...stats, id: 1, name: 'Model', useCount: 1 };
  const cheapSource = createLearnedWeaponSuccessor({ ...template, price: 1 });
  const expensiveSource = createLearnedWeaponSuccessor({ ...template, price: 1e9 });
  assert.deepEqual(cheapSource, expensiveSource);
  assert.equal(cheapSource.price, resolveWeaponPrice(cheapSource));
});

test('holding UI costs follow the exact source allocation and fail closed on missing quote', () => {
  const stack = { isHoldingAggregated: true, sourceStacks: [
    { id: 2, groupId: 2, quantity: 4, price: 1, modernizationUnitCost: 200 },
    { id: 1, groupId: 1, quantity: 2, price: 999999, modernizationUnitCost: 100 }
  ] };
  assert.equal(resolveModernizationCost(stack, 3), 400);
  assert.equal(resolveModernizationCost({ modernizationUnitCost: 17.5 }, 4), 70);
  assert.throws(() => resolveModernizationCost({ price: 100 }, 1), /Cena modernizacije/);
  assert.throws(() => resolveModernizationCost(stack, 8), /iznos/);
});
