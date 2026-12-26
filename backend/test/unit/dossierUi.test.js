import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_TABLE_COLUMNS,
  FACTORY_TABLE_COLUMNS,
  buildStateHeaderTiles,
  resolveRowActivation,
  selectColumns,
  toGameTabs,
  toStatTiles
} from '../../../frontend/src/utils/dossierUi.js';
import { sortRows } from '../../../frontend/src/utils/uiKit.js';

// Drzava i grad kao dosije (REQ-SW-587).

test('zaglavlje drzave: riznica sa prihodom, gradovi (okupirani crveno), teritorija i fabrike', () => {
  const tiles = Object.fromEntries(buildStateHeaderTiles({
    budget: 1500000, turnIncome: 25000, cityCount: 4, occupiedCityCount: 1, territoryKm2: 30000, factoryCount: 6, capital: { name: 'Alfa' }
  }).map((tile) => [tile.key, tile]));
  assert.equal(tiles.budget.label, 'Riznica');
  assert.equal(tiles.budget.tone, 'gold');
  assert.equal(tiles.budget.trend, 'up');
  assert.match(tiles.budget.hint, /\/ potez$/);
  assert.equal(tiles.cities.tone, 'red');
  assert.match(tiles.cities.hint, /1 okupiranih/);
  assert.match(tiles.territory.value, /km²$/);
  assert.equal(tiles.factories.value, '6');
  const quiet = Object.fromEntries(buildStateHeaderTiles({ budget: 0, cityCount: 2, capital: { name: 'Beta' } }).map((tile) => [tile.key, tile]));
  assert.equal(quiet.budget.hint, 'prihod nepoznat');
  assert.equal(quiet.cities.hint, 'glavni grad Beta');
});

test('KPI grada -> StatTile: tonovi i trend u bojama dizajn sistema', () => {
  const tiles = toStatTiles([
    { key: 'budget', label: 'Budzet', value: '1', tone: 'accent' },
    { key: 'population', label: 'Stanovnici', value: '2', hintTone: 'positive', hint: '+5' },
    { key: 'income', label: 'Prihod', value: '3', tone: 'negative', hintTone: 'negative' },
    { key: 'other', label: 'X', value: '4', tone: '' }
  ]);
  assert.deepEqual(tiles.map((tile) => tile.tone), ['gold', 'neutral', 'red', 'neutral']);
  assert.deepEqual(tiles.map((tile) => tile.trend), [null, 'up', 'down', null]);
});

test('tabovi: broj postaje badge, upozorenje ostaje', () => {
  assert.deepEqual(toGameTabs([{ key: 'cities', label: 'Gradovi', count: 3, alert: 'Ima okupiranih gradova' }, { key: 'overview', label: 'Pregled' }]), [
    { key: 'cities', label: 'Gradovi', badge: 3, alert: 'Ima okupiranih gradova' },
    { key: 'overview', label: 'Pregled', badge: null, alert: null }
  ]);
});

test('izabrani red: prvi klik bira, drugi na istom redu otvara; tudji red se samo bira', () => {
  assert.equal(resolveRowActivation({ selectedKey: null, rowKey: 5, canOpen: true }), 'select');
  assert.equal(resolveRowActivation({ selectedKey: 4, rowKey: 5, canOpen: true }), 'select');
  assert.equal(resolveRowActivation({ selectedKey: '5', rowKey: 5, canOpen: true }), 'open');
  assert.equal(resolveRowActivation({ selectedKey: 5, rowKey: 5, canOpen: false }), 'select');
});

test('kolone gradova i fabrika: skrivanje drzave i sortiranje po prihodu', () => {
  assert.ok(selectColumns(CITY_TABLE_COLUMNS, { showState: false }).every((column) => column.key !== 'stateName'));
  assert.equal(selectColumns(FACTORY_TABLE_COLUMNS).length, 7);
  assert.ok(CITY_TABLE_COLUMNS.every((column) => column.sortable));
  const cities = [
    { id: 1, projectedTaxIncome: 10, projectedFactoryIncome: 5 },
    { id: 2, projectedTaxIncome: 1, projectedFactoryIncome: 30 },
    { id: 3, projectedTaxIncome: 2, projectedFactoryIncome: 2 }
  ];
  const sorted = sortRows(cities, CITY_TABLE_COLUMNS, { key: 'projectedIncome', direction: 'desc' });
  assert.deepEqual(sorted.map((city) => city.id), [2, 1, 3]);
});
