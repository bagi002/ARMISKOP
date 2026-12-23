import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from './frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url)));
const { buildCategorySummary } = load('utils/armyPageViewsUi.js');
const { groupStacksByCategory } = load('utils/armyWeaponTreeUi.js');
const ArmyPurchaseOfferRow = load('components/ArmyPurchaseOfferRow.jsx').default;
const h = React.createElement;

// Issue #827 (REQ-SW-1334): puške nose poene i kad se natpis sa servera razlikuje od natpisa na stranici.
test('kategorija se prepoznaje po ključu, pa puške imaju poene, udio i tip', () => {
  const stacks = [
    { id: 1, name: 'FAL', category: 'small_arms', categoryLabel: 'Puske', quantity: 1000, unitPoints: 0.27, totalPoints: 270 },
    { id: 2, name: 'T-34', category: 'tanks', categoryLabel: 'Tenkovi', quantity: 1, unitPoints: 30, totalPoints: 30 }
  ];
  const rifles = buildCategorySummary({ smallArmsCount: 1000, weaponStacks: stacks }).find(({ value }) => value === 'small_arms');
  assert.equal(rifles.points, 270);
  assert.equal(rifles.share, 90);
  assert.equal(rifles.typeCount, 1);
  assert.deepEqual(groupStacksByCategory(stacks).map(([label]) => label), ['Puške', 'Tenkovi']);
});

test('red ponude u nabavci pokazuje poene puške sa decimalama, ne 0', async (t) => {
  const weapon = { id: 1, name: 'FAL', companyName: 'Orion', attack: 0.41, defense: 0.28, health: 0.64, price: 100, freeStock: 5 };
  const view = await mount(h(ArmyPurchaseOfferRow, { weapon, timeline: { turn: 1, year: 1948, month: 1 }, onSelect: () => {} }));
  t.after(() => view.unmount());
  assert.match(view.container.querySelector('.army-purchase-row-points').textContent, /^0,28/);
  assert.match(view.container.querySelector('.army-purchase-row-stats').textContent, /0,41.*0,28.*0,64/);
});

const { addShortageCover, buildCategoryLedger, buildHoldingShortage, buildUnitShortage } = load('utils/armyUnitShortageUi.js');
const WeaponBrief = load('components/army/weapons/WeaponBrief.jsx').default;
const ArmyCategoryLedger = load('components/army/ArmyCategoryLedger.jsx').default;

// Issue #826 (REQ-SW-1335): fali, naručeno i koliko stvarno fali poslije Rezerve i naručenog.
const unit = (id, tanks) => ({ id, name: `Jedinica ${id}`, type: 'unit', parentGroupId: 2, tankCount: tanks,
  capacity: [{ category: 'tanks', current: tanks, maximum: 30, missing: 30 - tanks, excess: 0 }] });
const groups = [
  { id: 1, name: 'Rezerva', type: 'unit', isDefault: true, parentGroupId: null, tankCount: 4 },
  { id: 2, name: 'Brigada', type: 'holding', parentGroupId: null }, unit(3, 10), unit(4, 30)
];
const incomingByNode = new Map([['army-root', { tankCount: 9 }], [1, { tankCount: 9 }], [2, {}], [3, {}], [4, {}]]);
const index = { groups, childrenByParent: new Map([[2, [groups[2], groups[3]]]]) };

test('manjak cijele vojske i holdinga odbija Rezervu i narudžbe koje stižu u Rezervu', () => {
  const [army] = buildUnitShortage({ groups }, incomingByNode.get('army-root'));
  assert.deepEqual([army.missing, army.fromReserve, army.arriving, army.toBuy], [20, 4, 9, 7]);
  const [holding] = buildHoldingShortage(index, 2, incomingByNode);
  assert.deepEqual([holding.missing, holding.fromReserve, holding.arriving, holding.toBuy], [20, 4, 9, 7]);
  const [whole] = buildHoldingShortage(index, null, incomingByNode);
  assert.equal(whole.arriving, 9, 'narudžba se na nivou vojske broji jednom');
});

test('popunjena jedinica ne preuzima narudžbe cijele vojske', () => {
  const tile = { key: 'tankCount', missing: 0 };
  assert.equal(addShortageCover([tile], { node: groups[3], groups, incomingByNode })[0].arriving, 0);
  assert.equal(addShortageCover([{ ...tile, missing: 20 }], { node: groups[2], groups, incomingByNode })[0].toBuy, 7);
});

test('zbirni broj čvora i tabela kategorija pokazuju fali, naručeno i stvarno fali', async (t) => {
  const formation = { rowByCategory: new Map([['tanks', { maximum: 30, missing: 20, excess: 0 }]]) };
  const tree = { groups, childrenByParent: new Map([[null, [groups[0], groups[1]]], [2, [groups[2], groups[3]]]]) };
  const commandCenter = { index: tree, rootNode: { id: 'army-root', isArmyRoot: true }, selectedNode: groups[2] };
  const strip = await mount(h(WeaponBrief, { army: { groups }, commandCenter, formation, incomingByNode, nodeActions: {}, activeCategory: 'all', onSelectCategory: () => {} }));
  t.after(() => strip.unmount());
  assert.match(strip.container.textContent, /Tenkovi10 \/ 30.*fali 20.*naručeno 9.*stvarno fali 7/);

  const category = { key: 'tankCount', value: 'tanks', label: 'Tenkovi', quantity: 44, points: 100, share: 100, typeCount: 1, incoming: 9 };
  const shortage = buildUnitShortage({ groups }, { tankCount: 9 });
  assert.deepEqual(buildCategoryLedger([category], shortage).total, { quantity: 44, points: 100, incomingPoints: 0, plannedPoints: 100, missing: 20, fromReserve: 4, incoming: 9, toBuy: 7 });
  const calls = [];
  const ledger = await mount(h(ArmyCategoryLedger, { categories: [category], shortage, onOpenCategory: (label) => calls.push(label) }));
  t.after(() => ledger.unmount());
  assert.deepEqual([...ledger.container.querySelector('thead').querySelectorAll('th')].slice(2, 6).map((cell) => cell.textContent), ['Fali', 'Iz Rezerve', 'Naručeno', 'Stvarno fali']);
  assert.deepEqual([...ledger.container.querySelector('thead').querySelectorAll('th')].slice(7, 9).map((cell) => cell.textContent), ['Udio', 'Udio (sa nar.)']);
  await click(ledger.container.querySelector('tbody').querySelector('tr'));
  assert.deepEqual(calls, ['Tenkovi']);
});

const { buildBranchBalance } = load('utils/armyPageViewsUi.js');
const { buildIncomingPointsByCategory } = load('utils/armyPlannedWeaponsUi.js');
const ArmyBranchBalanceBar = load('components/army/ArmyBranchBalanceBar.jsx').default;

// Issue #834 (REQ-SW-1339): udio po kategoriji sa naručenim i odnos KoV : RV i PVO.
test('udio sa naručenim i odnos snage KoV i RV i PVO računaju otvorene ugovore', async (t) => {
  const contracts = [
    { status: 'active', category: 'aircraft', unitPoints: 100, batches: [{ status: 'pending', quantity: 2 }, { status: 'delivered', quantity: 5 }] },
    { status: 'completed', category: 'tanks', unitPoints: 50, batches: [{ status: 'pending', quantity: 10 }] }
  ];
  const incomingPoints = buildIncomingPointsByCategory(contracts);
  assert.equal(incomingPoints.get('aircraft'), 200);
  assert.equal(incomingPoints.get('tanks'), undefined);

  const stacks = [
    { id: 1, name: 'T-55', category: 'tanks', categoryLabel: 'Tenkovi', quantity: 6, unitPoints: 100, totalPoints: 600 },
    { id: 2, name: 'MiG-21', category: 'aircraft', categoryLabel: 'Avioni', quantity: 2, unitPoints: 100, totalPoints: 200 }
  ];
  const categories = buildCategorySummary({ tankCount: 6, airplaneCount: 2, weaponStacks: stacks }, { airplaneCount: 2 }, incomingPoints);
  const tanks = categories.find(({ value }) => value === 'tanks');
  const aircraft = categories.find(({ value }) => value === 'aircraft');
  assert.equal(tanks.share, 75);
  assert.equal(tanks.plannedShare, 60);
  assert.equal(aircraft.share, 25);
  assert.equal(aircraft.plannedShare, 40);

  const balance = buildBranchBalance(categories);
  assert.equal(balance.ground.points, 600);
  assert.equal(balance.air.points, 200);
  assert.equal(balance.ratioLabel, '3,0 : 1');
  assert.equal(balance.plannedRatioLabel, '1,5 : 1');

  const bar = await mount(h(ArmyBranchBalanceBar, { balance }));
  t.after(() => bar.unmount());
  assert.match(bar.container.textContent, /KoV600 BP75%RV i PVO200 BP25%sa nar\. \+200 \(40%\)Odnos KoV : RV i PVO.*3,0 : 1.*sa nar\. 1,5 : 1/);
});
