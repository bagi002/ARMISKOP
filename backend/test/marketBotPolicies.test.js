import { resolveWeaponPrice } from '../src/models/weaponPricingPolicy.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLearnedWeaponSuccessor,
  resolveImprovedStats
} from '../src/models/marketBotLearningModel.js';
import { createFamilyUpgrade } from '../src/models/marketBotCatalogModel.js';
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

test('redovno izdanje ceka 3 meseca, a porodicna nadogradnja najmanje 24 meseca', () => {
  assert.equal(isRegularReleaseDue({ lastReleaseYear: 2026, lastReleaseMonth: 1 }, 2026, 3), false);
  assert.equal(isRegularReleaseDue({ lastReleaseYear: 2026, lastReleaseMonth: 1 }, 2026, 4), true);

  const latest = {
    id: 1,
    category: 'aircraft',
    familyKey: 'air_f16',
    versionIndex: 0,
    listedYear: 1995,
    listedMonth: 1
  };
  assert.equal(isFamilyUpgradeDue(latest, 1996, 12), false);
  assert.equal(isFamilyUpgradeDue(latest, 1997, 1), true);
  assert.equal(createFamilyUpgrade('aircraft', 'air_f16', 0, 1996), null);
  assert.equal(createFamilyUpgrade('aircraft', 'air_f16', 0, 1997).versionIndex, 1);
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

test('nauceni AI naslednik racuna cenu nakon konacnog HELTH balansa', () => {
  const template = {
    id: 7,
    name: 'Test tenk',
    category: 'tanks',
    attack: 50,
    defense: 60,
    health: 70,
    price: 6000,
    useCount: 0
  };
  const baseStats = resolveImprovedStats(template, 1);
  const successor = createLearnedWeaponSuccessor(template);

  assert.equal(successor.attack, baseStats.attack);
  assert.equal(successor.defense, baseStats.defense);
  assert.equal(successor.health, baseStats.health * 2);
  assert.equal(successor.price, resolveWeaponPrice(successor));
});
