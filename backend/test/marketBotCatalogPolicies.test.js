import assert from 'node:assert/strict';
import test from 'node:test';
import { marketBotFamiliesByCategory } from '../src/models/marketBotCatalog/index.js';
import {
  createInitialFamilyRelease,
  createMarketBotWeapon,
  listEligibleFamilies,
  resolveInitialVersionIndex
} from '../src/models/marketBotCatalogModel.js';
import { marketWeaponCategoryConstraints } from '../src/models/marketWeaponModel.js';
import { ACTIVE_WEAPON_HEALTH_MULTIPLIER } from '../src/models/weaponHealthBalancePolicy.js';
import {
  countActiveCategoryFamilies,
  hasCategoryDiversityDeficit,
  resolveCategoryDiversityTarget
} from '../src/repositories/simulationMarketBotDiversityPolicy.js';

test('regionalni katalog Balkana ima jedinstvene porodice i hronologiju 1950-2030', () => {
  const familyKeys = new Set();
  const variantNames = new Set();
  const requiredFamilyKeys = [
    'air_f16', 'air_mig29', 'air_rafale', 'tank_m84', 'tank_leopard2',
    'ad_patriot', 'heli_apache', 'art_nora', 'afv_lazar'
  ];

  for (const [category, families] of Object.entries(marketBotFamiliesByCategory)) {
    assert.ok(families.length >= 15, `${category} mora imati najmanje 15 porodica`);

    for (const family of families) {
      assert.equal(familyKeys.has(family.key), false, `duplikat kljuca ${family.key}`);
      assert.ok(Array.isArray(family.operators) && family.operators.length > 0);
      familyKeys.add(family.key);

      const firstYear = Number(family.variants[0].year);
      assert.ok(firstYear >= 1950 && firstYear <= 2030);
      assert.equal(createInitialFamilyRelease(category, family.key, firstYear - 1), null);
      assert.equal(resolveInitialVersionIndex(category, family.key, firstYear),
        family.variants.filter((variant) => variant.year === firstYear).length - 1);

      let previousPoints = null;
      let previousYear = Number.NEGATIVE_INFINITY;

      family.variants.forEach((variant, versionIndex) => {
        assert.equal(variantNames.has(variant.name), false, `duplikat naziva ${variant.name}`);
        assert.ok(variant.year >= previousYear, `${variant.name} mora pratiti hronologiju porodice`);
        assert.ok(variant.year >= 1950 && variant.year <= 2030);
        variantNames.add(variant.name);

        const weapon = createMarketBotWeapon(category, family.key, versionIndex);
        const points = weapon.attack + weapon.defense + weapon.health;
        if (previousPoints !== null) {
          assert.ok(points > previousPoints, `${variant.name} mora biti naprednija verzija`);
        }
        previousPoints = points;
        previousYear = variant.year;
      });

      if (family.serviceUntil !== null) {
        assert.ok(Number(family.serviceUntil) >= previousYear);
        assert.equal(createInitialFamilyRelease(category, family.key, family.serviceUntil + 1), null);
      }
    }
  }

  assert.ok(familyKeys.size >= 90);
  requiredFamilyKeys.forEach((familyKey) => assert.ok(familyKeys.has(familyKey)));
});

test('prvo izdanje bira najnoviju regionalno dostupnu verziju za godinu simulacije', () => {
  assert.equal(createInitialFamilyRelease('aircraft', 'air_f16', 1990).name, 'F-16C/D Blok 30');
  assert.equal(createInitialFamilyRelease('aircraft', 'air_f16', 2026).name, 'F-16 Blok 70');
  assert.equal(createInitialFamilyRelease('aircraft', 'air_f84', 1975), null);
  assert.ok(listEligibleFamilies('tanks', 2028).some((family) => family.key === 'tank_leopard2'));
});

test('dinamicki prag raznovrsnosti raste sublinearno i ne broji duple verzije', () => {
  const eligibleCount = listEligibleFamilies('aircraft', 2026).length;
  assert.equal(resolveCategoryDiversityTarget('aircraft', 2026), Math.ceil(Math.sqrt(eligibleCount)));

  const weapons = [
    { familyKey: 'air_f16', name: 'F-16C/D Blok 50+' },
    { familyKey: 'air_f16', name: 'F-16 Blok 70' },
    { familyKey: null, name: '  Rucni model  ' },
    { familyKey: null, name: 'rucni   model' }
  ];
  assert.equal(countActiveCategoryFamilies(weapons), 2);
  assert.equal(hasCategoryDiversityDeficit(weapons, 'aircraft', 2026), true);
});

test('svako buduce katalosko AI izdanje koristi dvostruki HELTH balans', () => {
  const weapon = createMarketBotWeapon('tanks', 'tank_m84', 0);
  const constraints = marketWeaponCategoryConstraints.tanks;

  assert.ok(weapon.health >= constraints.health.min * ACTIVE_WEAPON_HEALTH_MULTIPLIER);
  assert.ok(weapon.health <= constraints.health.max * ACTIVE_WEAPON_HEALTH_MULTIPLIER);
});
