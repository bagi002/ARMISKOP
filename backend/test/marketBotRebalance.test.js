import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialFamilyRelease } from '../src/models/marketBotCatalogModel.js';
import { resolveVariantPowerFactor } from '../src/models/marketBotPowerPolicy.js';
import { planCategoryRefresh } from '../src/repositories/simulationMarketBotRefreshPlanner.js';

function points(weapon) {
  return weapon.attack + weapon.defense + weapon.health;
}

test('snaga kataloske verzije prati tehnolosku epohu, ne duzinu porodice', () => {
  const f16 = createInitialFamilyRelease('aircraft', 'air_f16', 1988);
  const f104s = createInitialFamilyRelease('aircraft', 'air_f104', 1988);
  const iar99 = createInitialFamilyRelease('aircraft', 'air_iar99', 1988);

  assert.equal(f104s.name, 'F-104S Starfajter');
  assert.ok(points(f16) > points(f104s), 'F-16 iz 1987. mora biti jaci od F-104S iz 1980.');
  assert.ok(points(f16) > points(iar99), 'lovac mora biti jaci od trenazera iste epohe');
  assert.ok(resolveVariantPowerFactor(2020, 0) > resolveVariantPowerFactor(1960, 3));
});

test('osvezavanje ponovo izdaje dostupne porodice, spaja duplikate i cuva rucne stavke', () => {
  const weapons = [
    { id: 1, listingSource: 'ai_bot', familyKey: 'tank_t54_t55', attack: 50, defense: 60, health: 100 },
    { id: 2, listingSource: 'ai_bot', familyKey: 'tank_t54_t55', attack: 40, defense: 50, health: 90 },
    { id: 3, listingSource: 'ai_bot', familyKey: 'tank_sherman', attack: 30, defense: 40, health: 80 },
    { id: 4, listingSource: 'manual', familyKey: null, attack: 70, defense: 70, health: 150 },
    { id: 5, listingSource: 'ai_bot_learned', familyKey: 'learned:1', attack: 70, defense: 70, health: 150 }
  ];
  const plan = planCategoryRefresh('tanks', weapons, 1988);

  assert.equal(plan.replacements.length, 1);
  assert.equal(plan.replacements[0].release.name, 'T-55AM2');
  assert.deepEqual(plan.replacements[0].withdrawnIds, [1, 2]);
  assert.deepEqual(plan.retiredIds, [3]);
});

test('osvezavanje ne prazni kategoriju kada nema zamene', () => {
  const weapons = [
    { id: 7, listingSource: 'ai_bot', familyKey: 'tank_sherman', attack: 30, defense: 40, health: 80 },
    { id: 8, listingSource: 'ai_bot', familyKey: 'tank_sherman', attack: 35, defense: 45, health: 90 }
  ];
  const plan = planCategoryRefresh('tanks', weapons, 1988);

  assert.equal(plan.replacements.length, 0);
  assert.deepEqual(plan.retiredIds, [7]);
});
