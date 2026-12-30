import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1500 (Issue #1124): koliko je naoružanja po kategoriji zastarjelo i pohabano i šta se više ne može modernizovati.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildWeaponWear, formatWearShare } = load('utils/armyWearUi.js');
const WeaponWearLedger = load('components/army/weapons/WeaponWearLedger.jsx').default;
const ArmyWeaponStackTable = load('components/ArmyWeaponStackTable.jsx').default;
const h = React.createElement;

const stack = (id, category, quantity, conditionPercent, purchaseYear, modernizationLevel) => ({ id, name: `Tip ${id}`, category, quantity, conditionPercent, purchaseYear, modernizationLevel });
const stacks = [
  stack(1, 'tanks', 50, 95, 2018, 0),
  stack(2, 'tanks', 25, 90, 1995, 0),
  stack(3, 'tanks', 15, 40, 1990, 0),
  stack(4, 'tanks', 10, 50, 1985, 3),
  stack(5, 'aircraft', 8, 99, 2019, 3),
  stack(6, 'pvo', 0, 10, 1980, 0)
];

test('udjeli po kategoriji: preklop se broji jednom, a zamjena je samo ono za obnovu bez modernizacije', () => {
  const { rows, total, deadEndIds } = buildWeaponWear(stacks, 2020);
  assert.deepEqual(rows.map(({ value }) => value).sort(), ['aircraft', 'tanks']);
  const tanks = rows.find(({ value }) => value === 'tanks');
  assert.deepEqual([tanks.quantity, tanks.outdated, tanks.worn, tanks.renewal, tanks.modernizable, tanks.deadEnd], [100, 40, 25, 50, 40, 10]);
  assert.deepEqual([tanks.outdatedShare, tanks.wornShare, tanks.renewalShare, tanks.deadEndShare], [40, 25, 50, 10]);
  assert.equal(rows.find(({ value }) => value === 'aircraft').renewal, 0);
  assert.equal(total.quantity, 108);
  assert.deepEqual([...deadEndIds], [4]);
  assert.deepEqual([0, 0.2, 40.4, 99.7, 100].map(formatWearShare), ['0%', '<1%', '40%', '>99%', '100%']);
  assert.deepEqual(buildWeaponWear(undefined, 2020).rows, []);
});

test('tabela ističe ono što se ne može modernizovati, a red otvara kategoriju', async (t) => {
  const calls = [];
  const view = await mount(h(WeaponWearLedger, { wear: buildWeaponWear(stacks, 2020), onOpenCategory: (label) => calls.push(label) }));
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /10 kom se više ne može modernizovati/);
  const row = [...view.container.querySelector('tbody').querySelectorAll('tr')].find((entry) => /Tenkovi/.test(entry.textContent));
  assert.match(row.textContent, /Tenkovi100.*40%40 kom.*25%25 kom.*50%50 kom.*40 kom.*10%10 kom/);
  assert.equal(row.querySelector('.is-short').textContent, '10%');
  await click(row);
  assert.deepEqual(calls, ['Tenkovi']);
});

test('u spisku oznaku „za zamjenu“ nosi samo tip kojem modernizacija ne pomaže, i u objedinjenom redu', async (t) => {
  const rows = [stacks[2], { ...stacks[3], id: 'zbirno', isHoldingAggregated: true, sourceStacks: [{ id: 4 }, { id: 9 }] }];
  const view = await mount(h(ArmyWeaponStackTable, { compact: true, categoryStacks: rows, deadEndIds: new Set([4]), groupNameById: new Map(),
    sortConfig: { key: 'quantity', direction: 'desc' }, onSortChange() {}, onSelectStack() {}, stackActions: {} }));
  t.after(() => view.unmount());
  const marked = [...view.container.querySelector('tbody').querySelectorAll('tr')].map((row) => /za zamjenu/.test(row.textContent));
  assert.deepEqual(marked, [false, true]);
});
