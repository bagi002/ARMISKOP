import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLaunchDesign } from '../../src/companies/launchDesignPolicy.js';
import { SEED_MODEL_AGE_YEARS, resolveCatalogYear, resolveHeadStart } from '../../src/companies/modelEraPolicy.js';
import { resolveGeneration, resolveProjectGeneration } from '../../src/companies/modelGenerationPolicy.js';
import { listFamilies, pickFamily, resolveNextVersion } from '../../src/companies/names/nameRegistry.js';
import { resolveCombatPoints, resolveDesignStats } from '../../src/companies/productDesignPolicy.js';
import { WEAPON_ROLES } from '../../src/companies/weaponRoles.js';
import { COMPANY_PROFILES, listProfileCategories } from '../../src/companies/companyProfiles.js';
import { WEAPON_CATEGORY_LIMITS } from '../../../shared/weapons/weaponLimits.js';

const STYLES = ['eastern', 'western', 'european'];
const CATEGORIES = Object.keys(WEAPON_CATEGORY_LIMITS);

test('svaka porodica ima ulogu i godine verzija koje ne idu unazad', () => {
  for (const category of CATEGORIES) for (const style of STYLES) {
    for (const entry of listFamilies(category, style)) {
      assert.ok(WEAPON_ROLES[category][entry.role], `${entry.root}: nepoznata uloga ${entry.role}`);
      assert.equal(entry.years.length, entry.versions.length, entry.root);
      assert.ok(entry.years.every((year) => year >= 1890 && year <= 2030), entry.root);
      assert.deepEqual([...entry.years], [...entry.years].sort((left, right) => left - right), entry.root);
    }
  }
});

test('ponuda na početku partije prati godinu scenarija', () => {
  const names = (year) => COMPANY_PROFILES.flatMap((profile) => listProfileCategories(profile).flatMap(({ category, positions }) => positions
    .map((position) => ({ year, ...pickFamily(category, profile.style, new Set(), { maxYear: year, age: SEED_MODEL_AGE_YEARS[position] }) }))));
  for (const year of [1945, 1960, 1997, 2000]) for (const model of names(year)) assert.ok(model.year <= year, `${model.name} (${model.year}) u ${year}.`);
  const tanks = (year) => pickFamily('tanks', 'eastern', new Set(), { maxYear: year, age: 0 }).name;
  assert.equal(tanks(1945), 'T-34-85');
  assert.notEqual(tanks(1997), 'T-34-85');
});

test('nasljednik je noviji, a kad nove porodice još nema, firma dobija novu verziju sa oznakom godine', () => {
  const next = pickFamily('aircraft', 'western', new Set(['F-15']), { maxYear: 2030, afterYear: 1979, role: 'multirole', penalty: 6, generated: false });
  assert.ok(next.year > 1979, `${next.name} (${next.year})`);
  assert.equal(pickFamily('tanks', 'eastern', new Set(), { maxYear: 1945, afterYear: 1945, generated: false }), null);
  const version = resolveNextVersion({ category: 'tanks', style: 'eastern', root: 'T-34', versions: [{ name: 'T-34-85', versionIndex: 0 }], maxYear: 1945, year: 1945 });
  assert.equal(version.name, 'T-34-85 M1945');
});

test('godinu modela smije da pretekne samo firma sa najviše znanja, najviše pet godina', () => {
  const levels = (own, rival) => [{ companyId: 1, category: 'tanks', techLevel: own }, { companyId: 2, category: 'tanks', techLevel: rival }];
  assert.equal(resolveHeadStart(levels(0.9, 0.5), 1, 'tanks'), 5);
  assert.equal(resolveHeadStart(levels(0.9, 0.9), 1, 'tanks'), 0);
  assert.equal(resolveHeadStart(levels(0.5, 0.9), 1, 'tanks'), 0);
  assert.equal(resolveCatalogYear({ year: 1950, month: 1, turn: 20, startYear: 1945 }, 24), 1951);
  assert.equal(resolveCatalogYear({ year: 298, month: 1, turn: 0, startYear: 298 }), 1945, 'fantasy kalendar kreće od 1945.');
});

test('uloga mijenja odnos osobina, a ne ukupnu snagu', () => {
  const fighter = resolveDesignStats('aircraft', 0.5, 'balanced', { role: 'air_superiority' });
  const strike = resolveDesignStats('aircraft', 0.5, 'balanced', { role: 'strike' });
  assert.notDeepEqual(fighter, strike);
  assert.ok(strike.defense < fighter.defense);
  for (const category of CATEGORIES) for (const [key, role] of Object.entries(WEAPON_ROLES[category])) {
    assert.ok(Math.abs(Object.values(role.bias).reduce((sum, value) => sum + value, 0)) < 1e-9, `${category}.${key}`);
    const stats = resolveDesignStats(category, 0.9, 'balanced', { role: key });
    for (const stat of ['attack', 'defense', 'health']) assert.ok(stats[stat] <= WEAPON_CATEGORY_LIMITS[category][stat].max, `${key}.${stat}`);
  }
});

test('nova porodica druge uloge nije slabija od prethodnika', () => {
  const base = { category: 'aircraft', role: 'air_superiority', position: 'premium', mix: 'balanced', level: 0.6, ...resolveDesignStats('aircraft', 0.6, 'balanced', { role: 'air_superiority' }) };
  const { stats } = resolveLaunchDesign({ projectType: 'family', category: 'aircraft', role: 'strike', details: {} }, base, 0.5);
  assert.ok(resolveCombatPoints({ category: 'aircraft', ...stats }) >= resolveCombatPoints(base) - 1e-9);
});

test('svaka kategorija na početku ima najmanje dva proizvođača, a kapacitet firme ostaje cijeli', () => {
  for (const category of CATEGORIES) {
    const producers = COMPANY_PROFILES.filter((profile) => listProfileCategories(profile).some((entry) => entry.category === category));
    assert.ok(producers.length >= 2, `${category}: ${producers.map((profile) => profile.name)}`);
  }
  for (const profile of COMPANY_PROFILES) assert.ok(Math.abs(listProfileCategories(profile).reduce((sum, entry) => sum + entry.share, 0) - 1) < 1e-9);
});

test('generacija je redni broj modela firme u kategoriji', () => {
  const model = (id, launchedTurn, extra = {}) => ({ id, category: 'tanks', variant: 'base', phase: 'maturity', launchedTurn, ...extra });
  const products = [model(1, -8), model(2, -8), model(3, 5), model(4, 9, { variant: 'economy' }), model(5, 20, { phase: 'development' })];
  assert.deepEqual(products.map((product) => resolveGeneration(products, product)), [1, 1, 2, 2, 3]);
  assert.equal(resolveProjectGeneration(products, { projectType: 'family', category: 'tanks', baseProductId: 3 }), 3);
  assert.equal(resolveProjectGeneration(products, { projectType: 'process', category: 'tanks', baseProductId: 3 }), 2);
});
