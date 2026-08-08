import assert from 'node:assert/strict';
import test from 'node:test';
import { marketBotFamiliesByCategory } from '../src/models/marketBotCatalog/index.js';
import {
  createFamilyUpgrade,
  createInitialFamilyRelease,
  createMarketBotWeapon,
  listEligibleFamilies
} from '../src/models/marketBotCatalogModel.js';
import {
  isFamilyUpgradeDue,
  isRegularReleaseDue
} from '../src/repositories/simulationMarketBotSchedule.js';
import {
  isStaleRetirementCandidate,
  resolveCategoryBenchmark,
  resolveRetentionScore,
  selectStaleMarketWeapon,
  selectUnderperformingMarketWeapon
} from '../src/repositories/simulationMarketBotPerformance.js';
import { planCategoryCapacity } from '../src/repositories/simulationMarketBotCapacityPolicy.js';

test('katalog ima jedinstvene porodice i pocinje vremenski dostupnom verzijom 0', () => {
  const familyKeys = new Set();
  const variantNames = new Set();
  const requiredFamilyKeys = ['f16', 'mig', 'phantom', 'abrams', 'leopard', 'patriot', 'apache'];

  for (const [category, families] of Object.entries(marketBotFamiliesByCategory)) {
    assert.ok(families.length >= 15, `${category} mora imati najmanje 15 porodica`);
    const firstCategoryYear = Math.min(...families.map((family) => family.variants[0].year));
    assert.deepEqual(listEligibleFamilies(category, firstCategoryYear - 1), []);

    for (const family of families) {
      assert.equal(familyKeys.has(family.key), false, `duplikat kljuca ${family.key}`);
      familyKeys.add(family.key);
      assert.equal(createInitialFamilyRelease(category, family.key, family.variants[0].year - 1), null);

      const initialRelease = createInitialFamilyRelease(category, family.key, family.variants[0].year);
      assert.equal(initialRelease.versionIndex, 0);
      assert.equal(initialRelease.name, family.variants[0].name);

      let previousPoints = null;
      let previousYear = Number.NEGATIVE_INFINITY;

      family.variants.forEach((variant, versionIndex) => {
        assert.equal(variantNames.has(variant.name), false, `duplikat naziva ${variant.name}`);
        assert.ok(variant.year >= previousYear, `${variant.name} mora pratiti hronologiju porodice`);
        variantNames.add(variant.name);
        const weapon = createMarketBotWeapon(category, family.key, versionIndex);
        const points = weapon.attack + weapon.defense + weapon.health;

        if (previousPoints !== null) {
          assert.ok(points > previousPoints, `${variant.name} mora biti naprednija verzija`);
        }

        previousPoints = points;
        previousYear = variant.year;
      });
    }
  }

  assert.equal(familyKeys.size, 94);
  assert.equal(variantNames.size, 380);
  requiredFamilyKeys.forEach((familyKey) => assert.ok(familyKeys.has(familyKey)));
});

test('redovno izdanje ceka 3 meseca, a porodicna nadogradnja najmanje 24 meseca', () => {
  assert.equal(isRegularReleaseDue({ lastReleaseYear: 2026, lastReleaseMonth: 1 }, 2026, 3), false);
  assert.equal(isRegularReleaseDue({ lastReleaseYear: 2026, lastReleaseMonth: 1 }, 2026, 4), true);

  const latest = {
    id: 1,
    category: 'aircraft',
    familyKey: 'meteor',
    versionIndex: 0,
    listedYear: 1944,
    listedMonth: 1
  };
  assert.equal(isFamilyUpgradeDue(latest, 1945, 12), false);
  assert.equal(isFamilyUpgradeDue(latest, 1946, 1), true);
  assert.equal(createFamilyUpgrade('aircraft', 'meteor', 0, 1945), null);
  assert.equal(createFamilyUpgrade('aircraft', 'meteor', 0, 1946).versionIndex, 1);
});

test('starosno povlacenje je strogo posle 30 godina i ne cuva zauvek prodati model', () => {
  const exactlyThirtyYearsOld = { listedYear: 2000, listedMonth: 1, soldCopies: 0 };
  assert.equal(isStaleRetirementCandidate(exactlyThirtyYearsOld, 2030, 1), false);
  assert.equal(isStaleRetirementCandidate(exactlyThirtyYearsOld, 2030, 2), true);
  assert.equal(isStaleRetirementCandidate({ ...exactlyThirtyYearsOld, soldCopies: 1 }, 2031, 1), true);

  const manualStaleWeapon = {
    id: 1,
    listingSource: 'manual',
    soldCopies: 0,
    attack: 10,
    defense: 10,
    health: 10,
    price: 1000,
    listedYear: 1990,
    listedMonth: 1
  };
  const popularBotWeapon = {
    id: 2,
    listingSource: 'ai_bot',
    soldCopies: 100,
    attack: 100,
    defense: 100,
    health: 100,
    price: 1000,
    listedYear: 1990,
    listedMonth: 1
  };

  assert.equal(selectStaleMarketWeapon([manualStaleWeapon], { year: 2031, month: 2 }), null);
  assert.equal(
    selectStaleMarketWeapon([manualStaleWeapon, popularBotWeapon], { year: 2031, month: 2 }).id,
    1
  );
});

test('prodaja, kvalitet i konkurentnost biraju slabiju stavku bez obzira na izvor', () => {
  const weakManualWeapon = {
    id: 1,
    listingSource: 'manual',
    soldCopies: 0,
    attack: 40,
    defense: 40,
    health: 40,
    price: 1000,
    listedYear: 2020,
    listedMonth: 1
  };
  const popularBotWeapon = {
    id: 2,
    listingSource: 'ai_bot',
    soldCopies: 100,
    attack: 100,
    defense: 100,
    health: 100,
    price: 1000,
    listedYear: 2020,
    listedMonth: 1
  };
  const recentWeakWeapon = {
    ...weakManualWeapon,
    id: 3,
    listedYear: 2029
  };
  const competitiveWeapon = {
    ...popularBotWeapon,
    id: 4,
    soldCopies: 10,
    attack: 95,
    defense: 95,
    health: 95,
    price: 950
  };
  const categoryWeapons = [weakManualWeapon, popularBotWeapon, recentWeakWeapon, competitiveWeapon];
  const context = { year: 2030, month: 1 };
  const benchmark = resolveCategoryBenchmark(categoryWeapons);

  assert.ok(resolveRetentionScore(popularBotWeapon, benchmark) > resolveRetentionScore(weakManualWeapon, benchmark));
  assert.equal(selectUnderperformingMarketWeapon(categoryWeapons, context).id, 1);
  assert.equal(planCategoryCapacity(categoryWeapons, context).withdrawalCandidate.id, 1);
  assert.equal(planCategoryCapacity([], context).canInsert, true);
  assert.equal(
    planCategoryCapacity(categoryWeapons, context, { preferredWeaponId: 2 }).withdrawalCandidate.id,
    2
  );

  const uniformlyStrongMarket = Array.from({ length: 20 }, (_, index) => ({
    ...popularBotWeapon,
    id: index + 10,
    listingSource: index % 2 === 0 ? 'manual' : 'ai_bot'
  }));
  assert.equal(planCategoryCapacity(uniformlyStrongMarket, context).canInsert, false);
  assert.equal(planCategoryCapacity(uniformlyStrongMarket, context).withdrawalCandidate, null);

  const unsoldMarket = uniformlyStrongMarket.map((weapon) => ({ ...weapon, soldCopies: 0 }));
  assert.ok(selectUnderperformingMarketWeapon(unsoldMarket, context));

  const recentWeapons = categoryWeapons.map((weapon) => ({ ...weapon, listedYear: 2029 }));
  assert.equal(planCategoryCapacity(recentWeapons, context).canInsert, false);
  assert.equal(planCategoryCapacity(recentWeapons, context).withdrawalCandidate, null);
});
