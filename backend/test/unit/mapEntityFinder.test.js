import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMapEntityOptions, describeFinderResult, filterMapEntities, moveFinderIndex, normalizeSearch } from '../../../frontend/src/utils/mapEntityList.js';
import { resolveEscapeAction, resolveMapSelection } from '../../../frontend/src/utils/mapScreenUi.js';

// Tastaturni izbor drzave i grada na mapi (REQ-SW-586, #457).
const STATES = [{ id: 1, name: 'Srbija' }, { id: 2, name: 'Đakovica' }];
const CITY_A = { id: 10, name: 'Šabac', stateId: 1, population: 5 };
const CITY_B = { id: 11, name: 'Čačak', stateId: 1, population: 4 };
const SCENE = {
  states: [{ key: '1', name: 'Srbija' }, { key: 'n3', name: 'Srbi' }, { key: '2', name: '' }],
  cities: [CITY_A, CITY_B]
};

test('lista nudi samo drzave i gradove iz prikaza; nacionalnosti i prazna imena otpadaju', () => {
  const options = buildMapEntityOptions({ scene: SCENE, showCities: true, states: STATES });
  assert.deepEqual(options.map((option) => option.id), ['state-1', 'city-11', 'city-10']);
  assert.equal(options[1].detail, 'Grad · Srbija');
});

test('sakriveni sloj gradova ne otkriva gradove kroz listu', () => {
  const options = buildMapEntityOptions({ scene: SCENE, showCities: false, states: STATES });
  assert.deepEqual(options.map((option) => option.kind), ['state']);
  assert.deepEqual(buildMapEntityOptions({ scene: null, states: [] }), []);
});

test('izbor iz liste daje isti cilj kao klik misem', () => {
  const [stateOption, , cityOption] = buildMapEntityOptions({ scene: SCENE, showCities: true, states: STATES });
  assert.deepEqual(resolveMapSelection(stateOption.target), resolveMapSelection({ kind: 'state', stateKey: '1' }));
  assert.equal(cityOption.target.city, CITY_A);
  assert.equal(resolveMapSelection(cityOption.target).key, 'city-10');
});

test('pretraga ignorise dijakritike i velika slova; prazan rezultat ima poruku', () => {
  const options = buildMapEntityOptions({ scene: SCENE, showCities: true, states: STATES });
  assert.equal(normalizeSearch(' Đačak '), 'djacak');
  assert.deepEqual(filterMapEntities(options, 'sabac').items.map((option) => option.id), ['city-10']);
  assert.deepEqual(filterMapEntities(options, 'CACAK').items.map((option) => option.id), ['city-11']);
  const none = filterMapEntities(options, 'zzz');
  assert.equal(none.total, 0);
  assert.equal(describeFinderResult({ shown: 0, total: none.total }), 'Nema rezultata za ovu pretragu.');
  assert.equal(filterMapEntities(options, '').total, 3);
});

test('lista je ogranicena na 50 stavki uz poruku da se pretraga suzi', () => {
  const cities = Array.from({ length: 80 }, (_, index) => ({ id: index, name: `Grad ${index}`, stateId: 1 }));
  const result = filterMapEntities(buildMapEntityOptions({ scene: { states: [], cities }, states: STATES }), '');
  assert.equal(result.items.length, 50);
  assert.match(describeFinderResult({ shown: 50, total: result.total }), /prvih 50 od 80/);
});

test('strelice se krecu izmedju polja pretrage i stavki bez izlaska iz liste', () => {
  assert.equal(moveFinderIndex(-1, 'ArrowDown', 3), 0);
  assert.equal(moveFinderIndex(2, 'ArrowDown', 3), 2);
  assert.equal(moveFinderIndex(0, 'ArrowUp', 3), -1);
  assert.equal(moveFinderIndex(-1, 'ArrowUp', 3), -1);
  assert.equal(moveFinderIndex(0, 'End', 3), 2);
  assert.equal(moveFinderIndex(2, 'Home', 3), 0);
  assert.equal(moveFinderIndex(-1, 'ArrowDown', 0), -1);
});

test('Esc prvo zatvara pretragu, tek onda panel', () => {
  assert.equal(resolveEscapeAction({ hasFinder: true, hasMenu: true, hasSelection: true }), 'finder');
  assert.equal(resolveEscapeAction({ hasSelection: true }), 'selection');
});
