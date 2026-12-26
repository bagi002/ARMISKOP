import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TOASTS,
  addToast,
  gameTabIds,
  moveTabIndex,
  nextSortState,
  removeToast,
  resolveButtonVariant,
  resolveTone,
  sortRows
} from '../../../frontend/src/utils/uiKit.js';

// REQ-SW-571: logika baznih UI komponenti dizajn sistema igre.
const COLUMNS = [
  { key: 'name' },
  { key: 'budget' },
  { key: 'army', sortValue: (row) => row.army?.size }
];
const ROWS = [
  { id: 1, name: 'Beta', budget: 20, army: { size: 5 } },
  { id: 2, name: 'alfa', budget: 100, army: null },
  { id: 3, name: 'Gama', budget: 20, army: { size: 9 } },
  { id: 4, name: 'Delta 10', budget: null, army: { size: 1 } },
  { id: 5, name: 'Delta 9', budget: 3, army: { size: 2 } }
];
const ids = (rows) => rows.map((row) => row.id);

test('klik na zaglavlje: nova kolona rastuce, ista kolona mijenja smjer', () => {
  assert.deepEqual(nextSortState(null, 'name'), { key: 'name', direction: 'asc' });
  assert.deepEqual(nextSortState({ key: 'name', direction: 'asc' }, 'name'), { key: 'name', direction: 'desc' });
  assert.deepEqual(nextSortState({ key: 'name', direction: 'desc' }, 'name'), { key: 'name', direction: 'asc' });
  assert.deepEqual(nextSortState({ key: 'name', direction: 'desc' }, 'budget'), { key: 'budget', direction: 'asc' });
});

test('sortiranje: tekst bez obzira na velika slova i sa brojevima, stabilno, prazno na kraju u oba smjera', () => {
  assert.deepEqual(ids(sortRows(ROWS, COLUMNS, { key: 'name', direction: 'asc' })), [2, 1, 5, 4, 3]);
  assert.deepEqual(ids(sortRows(ROWS, COLUMNS, { key: 'budget', direction: 'asc' })), [5, 1, 3, 2, 4]);
  assert.deepEqual(ids(sortRows(ROWS, COLUMNS, { key: 'budget', direction: 'desc' })), [2, 1, 3, 5, 4]);
  assert.deepEqual(ids(sortRows(ROWS, COLUMNS, { key: 'army', direction: 'desc' })), [3, 1, 5, 4, 2]);
});

test('sortiranje bez stanja ili za nepoznatu kolonu vraca kopiju u istom redu', () => {
  const result = sortRows(ROWS, COLUMNS, null);
  assert.deepEqual(ids(result), [1, 2, 3, 4, 5]);
  assert.notEqual(result, ROWS);
  assert.deepEqual(ids(sortRows(ROWS, COLUMNS, { key: 'nema', direction: 'asc' })), [1, 2, 3, 4, 5]);
  assert.deepEqual(sortRows(undefined, COLUMNS, null), []);
});

test('tabovi: strelice kruze, Home/End idu na krajeve, ostali tasteri ne mijenjaju izbor', () => {
  assert.equal(moveTabIndex(3, 2, 'ArrowRight'), 0);
  assert.equal(moveTabIndex(3, 0, 'ArrowLeft'), 2);
  assert.equal(moveTabIndex(3, 1, 'Home'), 0);
  assert.equal(moveTabIndex(3, 1, 'End'), 2);
  assert.equal(moveTabIndex(3, 1, 'a'), 1);
  assert.equal(moveTabIndex(0, 0, 'ArrowRight'), 0);
});

test('obavjestenja: najvise cetiri, najstarije ispada, nepoznat ton postaje neutralan', () => {
  let list = [];
  for (let id = 1; id <= MAX_TOASTS + 2; id += 1) list = addToast(list, { id, title: `T${id}`, tone: id === 1 ? 'zuta' : 'gold' });
  assert.equal(list.length, MAX_TOASTS);
  assert.deepEqual(list.map((toast) => toast.id), [3, 4, 5, 6]);
  assert.equal(addToast([], { id: 9, tone: 'zuta' })[0].tone, 'neutral');
  assert.deepEqual(removeToast(list, 4).map((toast) => toast.id), [3, 5, 6]);
});

test('nepoznata varijanta dugmeta i ton padaju na podrazumijevane', () => {
  assert.equal(resolveButtonVariant('primary'), 'primary');
  assert.equal(resolveButtonVariant('neon'), 'secondary');
  assert.equal(resolveTone('ai'), 'ai');
  assert.equal(resolveTone(undefined), 'neutral');
});


test('kartica i pripadajuci panel imaju razlicite identifikatore u svakoj grupi', () => {
  const city = gameTabIds(':grad:', 'overview');
  const un = gameTabIds(':un:', 'overview');
  assert.deepEqual(city, { tabId: ':grad:-tab-overview', panelId: ':grad:-panel-overview' });
  assert.notEqual(city.tabId, un.tabId);
  assert.notEqual(city.panelId, un.panelId);
  assert.notEqual(city.panelId, gameTabIds(':grad:', 'factories').panelId);
});
