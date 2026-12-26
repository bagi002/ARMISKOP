import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeBattleHover, orderLegendMineFirst, resolveHomeFocus, resolveMineKeys
} from '../../../frontend/src/utils/mapFocusUi.js';

// Mapa za igraca: "Moja drzava", legenda i opis bitke (REQ-SW-616).
const STATES = [
  { id: 1, name: 'Alfa', confederationId: null },
  { id: 2, name: 'Konf', isConfederation: true, confederationId: null },
  { id: 3, name: 'Clan', confederationId: 2 },
  { id: 4, name: 'Beta', confederationId: null }
];

test('kljucevi mojih drzava prate nacin prikaza (clanica = konfederacija)', () => {
  assert.deepEqual([...resolveMineKeys(STATES, new Set([3]), 'states')], ['3']);
  assert.deepEqual([...resolveMineKeys(STATES, new Set([3]), 'confederations')], ['2']);
  assert.deepEqual([...resolveMineKeys(STATES, [1, 3], 'confederations')].sort(), ['1', '2']);
});

test('"Moja drzava" centrira na glavni grad, za konfederaciju na glavni grad clanice, inace na natpis', () => {
  const cities = [{ stateId: 3, x: 10, y: 20, isCapital: true }, { stateId: 1, x: 5, y: 6, isCapital: false }];
  assert.deepEqual(resolveHomeFocus({ states: STATES, ownIds: [2], cityMarkers: cities }), { key: 'home-2', x: 10, y: 20, zoomRatio: 2 });
  assert.deepEqual(resolveHomeFocus({ states: STATES, ownIds: [1], cityMarkers: cities }).x, 5, 'bez glavnog grada prvi grad');
  assert.deepEqual(resolveHomeFocus({ states: STATES, ownIds: [4], cityMarkers: cities, labels: { 4: { x: 1, y: 2 } } }), { key: 'home-4', x: 1, y: 2, zoomRatio: 2 });
  assert.equal(resolveHomeFocus({ states: STATES, ownIds: [], cityMarkers: cities }), null);
});

test('legenda: moje drzave prve, opis bitke sa stranama', () => {
  const ordered = orderLegendMineFirst([{ key: '1' }, { key: '4' }, { key: '3' }], new Set(['3']));
  assert.deepEqual(ordered.map((entry) => [entry.key, entry.isMine]), [['3', true], ['1', false], ['4', false]]);
  assert.deepEqual(orderLegendMineFirst([{ key: '1' }], null).map((entry) => entry.isMine), [false]);
  assert.equal(describeBattleHover({ name: 'Drina', attackerName: 'Beta', defenderName: 'Alfa' }), 'Bitka: Drina · Beta napada Alfa');
  assert.equal(describeBattleHover({ name: 'Drina' }), 'Bitka: Drina');
});
