import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1500 (Issue #1124): koliko je naoružanja po kategoriji zastarjelo i pohabano i šta se više ne može modernizovati.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildWeaponWear, formatWearShare, listFieldStacks } = load('utils/armyWearUi.js');
const WearCell = load('components/army/weapons/WearCell.jsx').default;
const ArmyWeaponStackTable = load('components/ArmyWeaponStackTable.jsx').default;
const h = React.createElement;

const stack = (id, category, quantity, conditionPercent, unitPoints, modernizationLevel) => ({ id, name: `Tip ${id}`, category, quantity, conditionPercent, unitPoints, modernizationLevel });
// Prosjek ponude po kategoriji: zastarjelo je ispod 60% (REQ-SW-1511), pa je granica tenkova 30, a aviona 90 poena.
const market = { tanks: 50, aircraft: 150 };
const stacks = [
  stack(1, 'tanks', 50, 95, 48, 0),
  stack(2, 'tanks', 25, 90, 29, 0),
  stack(3, 'tanks', 15, 40, 20, 0),
  stack(4, 'tanks', 10, 50, 31, 3),
  stack(5, 'aircraft', 8, 99, 160, 3),
  stack(6, 'pvo', 0, 10, 1, 0)
];

test('udjeli po kategoriji: preklop se broji jednom, a zamjena je samo ono za obnovu bez modernizacije', () => {
  const { rows, total, deadEndIds } = buildWeaponWear(stacks, market);
  assert.deepEqual(rows.map(({ value }) => value).sort(), ['aircraft', 'tanks']);
  const tanks = rows.find(({ value }) => value === 'tanks');
  assert.deepEqual([tanks.quantity, tanks.outdated, tanks.worn, tanks.renewal, tanks.deadEnd], [100, 40, 25, 50, 10]);
  assert.deepEqual([tanks.renewalShare, tanks.deadEndShare], [50, 10]);
  assert.equal(rows.find(({ value }) => value === 'aircraft').renewal, 0);
  assert.equal(total.quantity, 108);
  assert.deepEqual([...deadEndIds], [4]);
  assert.deepEqual([0, 0.2, 40.4, 99.7, 100].map(formatWearShare), ['0%', '<1%', '40%', '>99%', '100%']);
  assert.deepEqual(buildWeaponWear(undefined, market).rows, []);
});

// REQ-SW-1514 (Issue #1151)
test('osnovna Rezerva ne ulazi u stanje, osim kad je baš ona izabrana', () => {
  const placed = [{ id: 1, groupId: 5 }, { id: 2, groupId: '9' }, { id: 3, groupId: 9 }];
  const ids = (...args) => listFieldStacks(...args).map(({ id }) => id);
  assert.deepEqual(ids(placed, 9), [1]);
  assert.deepEqual(ids(placed, 9, 'army-root'), [1]);
  assert.deepEqual(ids(placed, 9, 9), [1, 2, 3]);
  assert.deepEqual(ids(placed, null), [1, 2, 3], 'vojska bez osnovne grupe');
  assert.deepEqual(listFieldStacks(undefined, 9), []);
});

test('kolona „Za obnovu“ daje procenat, komade i dio samo za zamjenu; kategorija bez takve opreme ima crticu', async (t) => {
  const calls = [];
  const { rows } = buildWeaponWear(stacks, market);
  const cell = (value) => h(WearCell, { row: rows.find((row) => row.value === value), isActive: false, onToggle: () => calls.push(value) });
  const view = await mount(h('table', null, h('tbody', null, h('tr', null, cell('tanks'), cell('aircraft'), cell('pvo')))));
  t.after(() => view.unmount());
  const cells = [...view.container.querySelectorAll('td')];
  assert.deepEqual(cells.map(({ textContent }) => textContent), ['50% 50 kom10 za zamjenu', '—', '—']);
  const button = cells[0].querySelector('button');
  assert.match(button.getAttribute('title'), /^Tenkovi: pohabano 25, zastarjelo 40 od 100 kom, samo za zamjenu 10\. Zastarjelo je ispod 30 poena po komadu\./);
  await click(button);
  assert.deepEqual(calls, ['tanks']);
});

test('u spisku oznaku „za zamjenu“ nosi samo tip kojem modernizacija ne pomaže, i u objedinjenom redu', async (t) => {
  const rows = [stacks[2], { ...stacks[3], id: 'zbirno', isHoldingAggregated: true, sourceStacks: [{ id: 4 }, { id: 9 }] }];
  const view = await mount(h(ArmyWeaponStackTable, { compact: true, categoryStacks: rows, deadEndIds: new Set([4]), groupNameById: new Map(),
    sortConfig: { key: 'quantity', direction: 'desc' }, onSortChange() {}, onSelectStack() {}, stackActions: {} }));
  t.after(() => view.unmount());
  const marked = [...view.container.querySelector('tbody').querySelectorAll('tr')].map((row) => /za zamjenu/.test(row.textContent));
  assert.deepEqual(marked, [false, true]);
});
