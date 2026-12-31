import assert from 'node:assert/strict';
import test from 'node:test';
import { averageMarketPoints, isWeaponOutdated, resolveOutdatedLimit } from '../../../shared/weapons/weaponObsolescence.js';

// REQ-SW-1511 (Issue #1143): zastarjelo je ispod 60% prosjeka ponude iste kategorije.
const offer = (category, points) => ({ category, attack: points * 3, defense: 0, health: 0 });
const market = averageMarketPoints([offer('aircraft', 100), offer('aircraft', 200), offer('tanks', 50), offer('pvo', 0)]);

test('prosjek je po kategoriji, a kategorija bez upotrebljive ponude nema granicu', () => {
  assert.deepEqual(market, { aircraft: 150, tanks: 50 });
  assert.equal(resolveOutdatedLimit('aircraft', market), 90);
  assert.equal(resolveOutdatedLimit('pvo', market), null);
  assert.equal(resolveOutdatedLimit('aircraft', undefined), null);
});

test('avion od 30 poena je zastario kad tržište nudi 100–200, a godine i modernizacija same ne odlučuju', () => {
  assert.equal(isWeaponOutdated({ category: 'aircraft', unitPoints: 30, purchaseYear: 1965, modernizationLevel: 2 }, market), true);
  assert.equal(isWeaponOutdated({ category: 'aircraft', unitPoints: 90, purchaseYear: 1930, modernizationLevel: 0 }, market), false);
  assert.equal(isWeaponOutdated({ category: 'aircraft', attack: 90, defense: 0, health: 0 }, market), true, 'bez gotovih poena računa ih iz performansi');
  assert.equal(isWeaponOutdated({ category: 'pvo', unitPoints: 1 }, market), false, 'bez ponude nema poređenja');
});
