import assert from 'node:assert/strict';
import test from 'node:test';
import { listFamilies } from '../../src/companies/names/nameRegistry.js';
import { listModernizedNames, resolveModernizedName } from '../../../shared/weapons/modernizationNames.js';
import { MODERNIZATION_NAMES } from '../../../shared/weapons/modernizationNameTable.js';
import { listModernizationNameOptions, resolveDefaultModernizedName } from '../../../frontend/src/utils/weaponModernizationPresetUi.js';

// REQ-SW-1473 (Issue #1097): svaki model ima predefinisan naziv za sva tri nivoa modernizacije.
const CATEGORIES = ['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'pvo', 'aircraft', 'helicopters'];
const catalogue = CATEGORIES.flatMap((category) => ['eastern', 'western', 'european']
  .flatMap((style) => listFamilies(category, style).flatMap(({ versions }) => versions)));
const key = (name) => name.toLowerCase().replace(/[^a-z0-9+]+/g, '');

test('svaki model iz registra ima tri različita naziva koji nisu naziv drugog modela', () => {
  const known = new Set(catalogue.map(key));
  for (const name of catalogue) {
    const plan = listModernizedNames(name);
    assert.deepEqual(plan.map(({ level }) => level), [1, 2, 3], name);
    assert.equal(new Set([name, ...plan.map((step) => step.name)].map(key)).size, 4, name);
    for (const step of plan) assert.ok(!known.has(key(step.name)), `${name} → ${step.name} je naziv modela iz registra`);
  }
});

test('tabela koristi tačne nazive modela i nijedan naziv se ne ponavlja', () => {
  const models = new Set(catalogue);
  assert.deepEqual(Object.keys(MODERNIZATION_NAMES).filter((name) => !models.has(name)), []);
  const names = Object.values(MODERNIZATION_NAMES).flat();
  assert.equal(new Set(names.map(key)).size, names.length);
});

test('niz se nastavlja sa nivoa 1 i 2, i kad je zadržan stari naziv', () => {
  assert.equal(resolveModernizedName('T-55', 0), 'T-55M');
  assert.equal(resolveModernizedName('T-55M', 1), 'T-55AM2');
  assert.equal(resolveModernizedName('T-55', 1), 'T-55AM2');
  assert.equal(resolveModernizedName('T-55AM2', 2), 'T-55AMV');
  assert.equal(resolveModernizedName('T-55AMV', 3), null);
});

test('ostali modeli dobijaju oznaku nivoa, a broj u imenu modela ostaje', () => {
  assert.equal(resolveModernizedName('Leclerc', 0), 'Leclerc M1');
  assert.equal(resolveModernizedName('Leclerc M1', 1), 'Leclerc M2');
  assert.equal(resolveModernizedName('HMMWV M1114', 0), 'HMMWV M1114 Mod 1');
  assert.equal(resolveModernizedName('M113', 0), 'M113 Mod 1');
  assert.equal(resolveModernizedName('M113 Mod 1', 1), 'M113 Mod 2');
  assert.equal(resolveModernizedName('Moj tenk', 1), 'Moj tenk M2');
});

test('prozor nudi predefinisan naziv, a sadašnji i ranije izabrani ostaju u izboru', () => {
  const stack = { name: 'MiG-29', modernizationLevel: 0 };
  assert.deepEqual(listModernizationNameOptions([], stack).map(({ name }) => name), ['MiG-29SD', 'MiG-29']);
  assert.equal(resolveDefaultModernizedName([], stack), 'MiG-29SD');
  assert.equal(resolveDefaultModernizedName(['MiG-29'], stack), 'MiG-29SD', 'raniji podrazumijevani naziv ne potiskuje predefinisani');
  assert.equal(resolveDefaultModernizedName(['MiG-29 Vitez'], stack), 'MiG-29 Vitez');
  assert.equal(resolveDefaultModernizedName([], null), '');
});
