import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialFamilyRelease, listEligibleFamilies, marketBotCategoryKeys } from '../src/models/marketBotCatalogModel.js';
import { hasOfferDeficit, offerBands, preservesOfferCoverage, selectBalancedFamily } from '../src/repositories/simulationMarketBotOfferPolicy.js';
import { selectNewFamily } from '../src/repositories/simulationMarketBotReleasePlanner.js';
import { resolveWeaponPrice } from '../src/models/weaponPricingPolicy.js';

test('svaka epoha 1950-2030 dobija dostupne nivoe, jedinstvene porodice i tacne cene', () => {
  for (let year = 1950; year <= 2030; year += 1) {
    for (const category of marketBotCategoryKeys) {
      const weapons = [];
      let candidates = listEligibleFamilies(category, year);
      while (hasOfferDeficit(weapons, category, year)) {
        const family = selectBalancedFamily(category, year, weapons, candidates);
        assert.ok(family, `${category}/${year}`);
        const weapon = createInitialFamilyRelease(category, family.key, year);
        assert.ok(weapon.introducedYear <= year);
        assert.equal(weapon.price, resolveWeaponPrice(weapon));
        weapons.push(weapon);
        candidates = candidates.filter((item) => item !== family);
      }
      assert.ok(weapons.length <= Math.ceil(Math.sqrt(listEligibleFamilies(category, year).length)) + 2);
      const { tier, available } = offerBands(category, year);
      assert.deepEqual(new Set(weapons.map(tier)), available);
      for (const weapon of weapons) {
        assert.ok(preservesOfferCoverage(weapons, weapon, year, { ...weapon }));
        if (weapons.filter((item) => tier(item) === tier(weapon)).length === 1) {
          assert.equal(preservesOfferCoverage(weapons, weapon, year), false);
        }
      }
    }
  }
});

test('iscrpljena istorija dozvoljava dopunu posle 24 meseca bez dupliranja aktivne porodice', () => {
  const category = 'tanks';
  const families = listEligibleFamilies(category, 1988);
  const context = { year: 1988, month: 1, groupedWeapons: new Map([[category, []]]),
    latestHistory: new Map(families.map((family) => [`${category}:${family.key}`, { listedYear: 1987, listedMonth: 1 }])) };
  assert.equal(selectNewFamily(context, category), null);
  context.month = 1; context.year = 1989;
  const selected = selectNewFamily(context, category);
  assert.ok(selected);
  context.groupedWeapons.get(category).push(createInitialFamilyRelease(category, selected.key, 1989));
  assert.notEqual(selectNewFamily(context, category)?.key, selected.key);
});
