import assert from 'node:assert/strict';
import test from 'node:test';
import {
  armyAllowsCity,
  armyMobilizeHref,
  buildMapMobilizePayload,
  describeMobilizeBlock,
  listCommandedArmies
} from '../../../frontend/src/utils/mapMobilizeUi.js';

// Mobilizacija sa panela grada na mapi (Issue #659, REQ-SW-1280, REQ-SW-1281).

test('bira samo vojske kojima igrac komanduje i koje smiju u izabrani grad', () => {
  const armies = [{ id: 1, name: 'TO' }, { id: 2, name: 'Tuđa' }];
  assert.deepEqual(listCommandedArmies(armies, (id) => id === 1).map((army) => army.id), [1]);
  assert.equal(armyAllowsCity({ baseCityOptions: [{ id: 11, name: 'Selo' }] }, 11), true);
  assert.equal(armyAllowsCity({ baseCityOptions: [{ id: 10, name: 'Glavni' }] }, 11), false);
});

test('payload šalje pješadijski bataljon sa cityId izabranog grada', () => {
  const payload = buildMapMobilizePayload(11);
  assert.equal(payload.type, 'unit');
  assert.equal(payload.unitType, 'infantry');
  assert.equal(payload.cityId, 11);
  assert.equal(payload.nameIsAuto, true);
  assert.ok(payload.personnel > 0);
});

test('napredna mobilizacija otvara Raspored sa cityId i povratkom na mapu', () => {
  const href = armyMobilizeHref(258, 7, 11, '/simulations/258/map?selection=city-11');
  assert.match(href, /^\/simulations\/258\/armies\/7\?/);
  assert.match(href, /view=structure/);
  assert.match(href, /cityId=11/);
  assert.match(href, /from=/);
});

test('panel kaže zašto mobilizacija nije moguća', () => {
  assert.equal(describeMobilizeBlock({ commandedCount: 0, eligibleCount: 0, cityOwned: true }), 'Nema vojske u kojoj možeš mobilisati bataljon.');
  assert.equal(describeMobilizeBlock({ commandedCount: 1, eligibleCount: 0, cityOwned: true }), 'Ovaj grad nije dostupan za mobilizaciju (okupacija ili tuđa kontrola).');
  assert.equal(describeMobilizeBlock({ commandedCount: 1, eligibleCount: 1, cityOwned: true }), '');
  assert.equal(describeMobilizeBlock({ commandedCount: 0, eligibleCount: 0, cityOwned: false }), '');
});
