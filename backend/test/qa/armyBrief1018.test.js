import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Pregled vojske u tri pitanja (REQ-SW-1431, Issue #1018).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Desk = load('components/army/ArmyOverviewDesk.jsx').default;
const { buildShortageBrief, countWeakUnits, describeShortage, resolveRefillable, summarizeForce } = load('utils/armyBriefUi.js');
const { buildArmyStructureIndex, resolveArmyRootNode } = load('utils/armyCommandCenterUi.js');
const { buildNodeFormation } = load('utils/armyNodeFormationUi.js');
const { buildBranchBalance, buildCategorySummary } = load('utils/armyPageViewsUi.js');
const { buildUnitShortage } = load('utils/armyUnitShortageUi.js');
const { createSort, nextSort, sortBoardUnits } = load('utils/armyBoardSortUi.js');
const h = React.createElement;

const row = (category, current, maximum) => ({ category, current, maximum, missing: Math.max(0, maximum - current), excess: Math.max(0, current - maximum) });
const unit = (id, unitType, capacity, extra = {}) => ({ id, name: `${id}. bataljon`, type: 'unit', parentGroupId: 2, unitType, effectiveUnitType: unitType, personnel: 600, totalPersonnel: 600, zone: 'active', zonePhase: null, capacity, ...extra });
const stack = (id, category, quantity, extra = {}) => ({ id, groupId: 1, name: `Model ${id}`, category, quantity, conditionPercent: 90, purchaseYear: 1950, ...extra });
const reserveStacks = [stack(1, 'artillery', 4), stack(2, 'aircraft', 3, { transitKind: 'leaving' }), stack(3, 'tanks', 50, { conditionPercent: 40 })];
const groups = [
  { id: 1, name: 'Rezerva', type: 'unit', isDefault: true, parentGroupId: null, zone: 'reserve', artilleryCount: 4, airplaneCount: 3, tankCount: 50, weaponStacks: reserveStacks },
  { id: 2, name: '1. brigada', type: 'holding', parentGroupId: null, zone: 'active' },
  unit(3, 'infantry', [row('small_arms', 600, 600), row('artillery', 1, 10), row('pvo', 9, 4)]),
  unit(4, 'armored', [row('small_arms', 600, 600), row('tanks', 40, 60), row('pvo', 0, 4)]),
  unit(5, 'aviation', [row('small_arms', 600, 600), row('aircraft', 10, 30)], { zone: 'formation', zonePhase: 'leaving' })
];
const army = { id: 1, name: 'Vojska', groups, weaponStacks: reserveStacks, defaultGroupId: 1, smallArmsCount: 1800, artilleryCount: 5, tankCount: 90, pvoCount: 9, airplaneCount: 13, points: 900, rawPoints: 1000,
  personnel: 1800, turnCosts: { salary: 100, upkeep: 50, installments: 7 }, upkeep: { perTurn: 50 } };
const incoming = { pvoCount: 1 };

function makeProps(record = army, overrides = {}) {
  const index = buildArmyStructureIndex(record.groups);
  const categories = buildCategorySummary(record, incoming);
  return {
    army: record, simulation: { currentYear: 1951 }, commandCenter: { index, rootNode: resolveArmyRootNode(record), stateColor: '#c00' },
    categories, branchBalance: buildBranchBalance(categories), shortage: buildUnitShortage(record, incoming),
    onOpenView: () => {}, onOpenCategory: () => {}, resolveOrderLink: (category) => `/nabavka?category=${category}`, ...overrides
  };
}
const briefOf = (record = army) => buildShortageBrief(record, buildUnitShortage(record, incoming), buildNodeFormation(buildArmyStructureIndex(record.groups), resolveArmyRootNode(record)));

test('aktivni i rezervni sastav zajedno su ukupno ljudstvo, a vrste ukupan broj jedinica', () => {
  const force = summarizeForce(groups);
  assert.deepEqual([force.unitCount, force.personnel, force.active, force.reserve, force.moving], [3, 1800, 1200, 600, 600]);
  assert.equal(force.active + force.reserve, army.personnel);
  assert.deepEqual(force.types.map(({ label, unitCount, personnel }) => [label, unitCount, personnel]), [['Pješadijske', 1, 600], ['Oklopne', 1, 600], ['Avijacija', 1, 600]]);
  assert.ok(force.absent.includes('Helikopterske') && !force.absent.includes('Bez vrste'));
  assert.deepEqual(summarizeForce([{ id: 9, type: 'unit', personnel: 80 }]).types.map(({ label }) => label), ['Bez vrste']);
});

test('stvarno fali je isti broj kao u Naoružanju i Nabavci, najveći prvi', () => {
  const brief = briefOf();
  assert.deepEqual(brief.short.map(({ value, have, need, toBuy, fromReserve, arriving }) => [value, have, need, toBuy, fromReserve, arriving]),
    [['aircraft', 13, 30, 17, 3, 0], ['artillery', 5, 10, 5, 4, 0], ['pvo', 9, 8, 3, 0, 1], ['tanks', 90, 60, 0, 20, 0]]);
  const same = new Map(buildUnitShortage(army, incoming).map(({ value, toBuy }) => [value, toBuy]));
  brief.short.forEach(({ value, toBuy }) => assert.equal(toBuy, same.get(value)));
  assert.equal(brief.short.find(({ value }) => value === 'pvo').excess, 5, 'višak jedne jedinice objašnjava zašto druga traži');
  assert.deepEqual([brief.full, brief.unused].map((rows) => rows.map(({ value }) => value)), [['small_arms'], ['armored_vehicles', 'helicopters']]);
  assert.match(describeShortage(brief, 3).text, /Najviše fali 17 aviona/);
  assert.match(describeShortage({ short: [] }, 0).text, /nema jedinica/);
});

// Issue #1139 (REQ-SW-1509): višak je na istoj traci, desno od crte „treba“.
test('višak je ono što ostane poslije popune iz Rezerve i vidi se na traci sa brojem', async (t) => {
  const brief = briefOf();
  const rows = [...brief.short, ...brief.full];
  assert.deepEqual(rows.map(({ value, surplus, excess }) => [value, surplus, excess]), [['aircraft', 0, 0], ['artillery', 0, 0], ['pvo', 5, 5], ['tanks', 30, 0], ['small_arms', 0, 0]]);
  rows.forEach(({ have, need, surplus, missing, fromReserve }) => assert.equal(have - need, surplus - (missing - fromReserve)));
  const view = await mount(h(Desk, makeProps({ ...army, helicopterCount: 6 })));
  t.after(() => view.unmount());
  const lines = [...view.container.querySelector('.ks-army-shortage').querySelector('tbody').querySelectorAll('tr')];
  assert.deepEqual(lines.map((line) => [line.querySelector('.ks-army-supply').textContent, line.querySelector('small').textContent]), [
    ['', 'u Rezervi čeka 3'], ['', 'u Rezervi čeka 4'], ['+5', 'naručeno 1 · višak u drugim jedinicama'],
    ['+30', 'u Rezervi čeka 20 · višak u Rezervi'], ['', 'popunjeno'], ['+6', 'višak u Rezervi']
  ]);
  assert.equal(lines[2].querySelector('svg').getAttribute('aria-label'), 'Popunjeno 50%, fali 3, višak 5');
  assert.equal(lines[5].querySelector('svg').getAttribute('aria-label'), 'Jedinice ne traže, višak 6');
  assert.doesNotMatch(view.container.textContent, /Bez manjka/);
});

test('do crte su popunjeno, Rezerva, naručeno i manjak, a predug višak je presječen', () => {
  const { buildSupplySegments } = load('components/army/brief/SupplyBar.jsx');
  const read = (row) => { const { parts, isCut } = buildSupplySegments(row); return [parts.map(({ className, x, width }) => [className, x, width]), isCut]; };
  const none = { missing: 0, fromReserve: 0, arriving: 0, toBuy: 0, surplus: 0 };
  assert.deepEqual(read({ ...none, need: 100, missing: 40, fromReserve: 10, arriving: 5, toBuy: 25, surplus: 20 }),
    [[['is-active', 0, 60], ['is-reserve', 60, 10], ['is-ordered', 70, 5], ['is-missing', 75, 25], ['is-surplus', 100, 20]], false]);
  assert.deepEqual(read({ ...none, need: 10, surplus: 30 }), [[['is-active', 0, 100], ['is-surplus', 100, 50]], true]);
  assert.deepEqual(read({ ...none, need: 0, surplus: 6 }), [[['is-surplus', 100, 50]], true]);
  assert.deepEqual(read({ ...none, need: 0 }), [[], false]);
});

test('popuna se nudi samo za ono što se odmah može prebaciti', () => {
  assert.equal(resolveRefillable(groups, 'artillery'), 4);
  assert.equal(resolveRefillable(groups, 'tanks'), 20);
  assert.equal(resolveRefillable(groups, 'aircraft'), 0, 'avioni su u prevozu, a jedinica mijenja sastav');
});

test('tri ploče, jedno dugme po kategoriji, a trošak otvara razradu i spremnost', async (t) => {
  const calls = [];
  // „Pokaži za obnovu“ traži pohabanu opremu u jedinici; ona u Rezervi se ne broji (REQ-SW-1514).
  const record = { ...army, weaponStacks: [...reserveStacks, stack(4, 'tanks', 40, { groupId: 4, conditionPercent: 40 })] };
  const view = await mount(h(Desk, makeProps(record, { onRefillNode: (node, category) => calls.push([node.isArmyRoot, category]), onOpenView: (...args) => calls.push(args), onOpenCategory: (label) => calls.push(label) })));
  t.after(() => view.unmount());
  const { container } = view;
  assert.deepEqual([...container.querySelectorAll('h2')].map(({ textContent }) => textContent), ['Koga imam', 'Šta mi fali', 'Koliko vrijedi i košta']);
  const rows = [...container.querySelector('.ks-army-shortage').querySelector('tbody').querySelectorAll('tr')];
  assert.deepEqual(rows.map((entry) => entry.querySelector('.is-action').textContent), ['Naruči 17', 'Popuni iz Rezerve (4)', 'Naruči 3', 'Popuni iz Rezerve (20)', '']);
  assert.equal(container.querySelectorAll('.variant-primary').length, 1, 'jedna glavna radnja');
  await click(findButton(container, 'Popuni iz Rezerve (4)'));
  await click(findButton(container, 'Pokaži za obnovu'));
  await click(findButton(rows[4], 'Puške'));
  assert.deepEqual(calls, [[true, 'artillery'], ['weapons', { node: 'army-root', worn: true }], 'Puške']);
  assertSameNode(container.querySelector('.army-readiness-list'), null);
  const cost = container.querySelector('.ks-army-cost');
  assert.match(cost.textContent, /157 EUR/);
  await click(cost);
  assert.equal(cost.getAttribute('aria-expanded'), 'true');
  assert.match(container.querySelector('.ks-army-cost-details').textContent, /Plate vojnika.*Održavanje naoružanja.*Rate ugovora.*Spremnost i održavanje/);
});

// Issue #1131 i #1136 (REQ-SW-1502, REQ-SW-1506): stanje naoružanja na dnu ploče „Šta mi fali“, red po kategoriji.
test('stanje naoružanja: ukupno, pa po kategoriji procenat i komadi za svako stanje, najgora prva', async (t) => {
  const calls = [];
  const wornOut = [stack(1, 'tanks', 60), stack(2, 'tanks', 30, { conditionPercent: 40 }), stack(3, 'tanks', 10, { conditionPercent: 40, modernizationLevel: 3 }),
    stack(4, 'artillery', 5, { unitPoints: 10 }), stack(5, 'pvo', 9)];
  // Oprema je u jedinici 4; pohabani tenkovi i topovi u Rezervi (grupa 1) ne ulaze u komade ni u procente (REQ-SW-1514).
  const inUnits = wornOut.map((entry) => ({ ...entry, groupId: 4 }));
  const inReserve = [stack(8, 'tanks', 500, { conditionPercent: 20 }), stack(9, 'aircraft', 7, { conditionPercent: 20 })];
  const view = await mount(h(Desk, makeProps({ ...army, marketPoints: { artillery: 20 }, weaponStacks: [...inUnits, ...inReserve] }, { onOpenView: (...args) => calls.push(args) })));
  t.after(() => view.unmount());
  const wear = view.container.querySelector('.ks-army-wear');
  assert.match(wear.querySelector('header').textContent, /45 kom za obnovu, od toga 10 samo za zamjenu/);
  assert.deepEqual([...wear.querySelector('thead').querySelectorAll('th')].map(({ textContent }) => textContent), ['Naoružanje', 'Odnos', 'U redu', 'Pohabano', 'Zastarjelo', 'Za modernizaciju', 'Za zamjenu']);
  const lines = [...wear.querySelector('tbody').querySelectorAll('tr')];
  assert.deepEqual(lines.map((line) => [line.querySelector('th').textContent, ...[...line.querySelectorAll('td')].slice(1).map(({ textContent }) => textContent)]), [
    ['Artiljerija', '—', '—', '100% 5', '100% 5', '—'],
    ['Tenkovi', '60% 60', '40% 40', '—', '30% 30', '10% 10'],
    ['PVO', '100% 9', '—', '—', '—', '—']
  ]);
  assertSameNode(lines[2].querySelector('button'), null);
  assert.deepEqual([...lines[1].querySelectorAll('.ui-segment-value')].map((bar) => Number(bar.getAttribute('width'))), [60, 30, 10], 'u redu, za modernizaciju i za zamjenu daju cijelu traku');
  assert.equal(lines[1].getAttribute('title'), 'Tenkovi: pohabano 40, zastarjelo 0 od 100 kom, samo za zamjenu 10');
  await click(findButton(wear, 'Tenkovi'));
  assert.deepEqual(calls, [['weapons', { node: 'army-root', worn: 'tanks' }]]);
});

test('ispravna oprema ima jednu rečenicu, a vojska bez opreme nema ništa o stanju', async (t) => {
  const good = await mount(h(Desk, makeProps({ ...army, weaponStacks: [stack(1, 'tanks', 5, { groupId: 4 })] })));
  t.after(() => good.unmount());
  assert.match(good.container.textContent, /Jedinice nemaju pohabanu ni zastarjelu opremu\./);
  assertSameNode(good.container.querySelector('.ks-army-wear'), null);
  const bare = await mount(h(Desk, makeProps({ ...army, weaponStacks: [] })));
  t.after(() => bare.unmount());
  assert.doesNotMatch(bare.container.textContent, /pohaban/i);
});

test('snaga po naoružanju: poeni i procenat svih sedam kategorija, zbir kao odnos vidova (#1081)', async (t) => {
  const strong = [stack(1, 'tanks', 10, { attack: 60, defense: 50, health: 30 }), stack(2, 'aircraft', 10, { attack: 60, defense: 50, health: 30 }), stack(3, 'small_arms', 1, { attack: 3, defense: 2, health: 1 })];
  const opened = [];
  const record = { ...army, weaponStacks: strong };
  const view = await mount(h(Desk, makeProps(record, { onOpenCategory: (label) => opened.push(label) })));
  t.after(() => view.unmount());
  const table = view.container.querySelector('.ks-army-worth');
  const rows = [...table.querySelector('tbody').querySelectorAll('tr')].map((entry) => entry.textContent);
  assert.equal(rows.length, 7);
  assert.match(rows.find((text) => text.startsWith('Tenkovi')), /^Tenkovi50%\d+/);
  assert.match(rows.find((text) => text.startsWith('Avioni')), /^Avioni50%\d+/);
  assert.match(rows.find((text) => text.startsWith('Puške')), /^Puške<1%/);
  assert.equal(rows.find((text) => text.startsWith('PVO')), 'PVO——');
  const categories = buildCategorySummary(record, incoming);
  const { ground, air } = buildBranchBalance(categories);
  assert.ok(Math.abs(categories.reduce((sum, { points }) => sum + points, 0) - ground.points - air.points) < 1e-6);
  await click(findButton(table, 'Tenkovi'));
  assert.deepEqual(opened, ['Tenkovi']);
});

test('prazna i popunjena vojska nemaju tabelu manjka', async (t) => {
  const empty = await mount(h(Desk, makeProps({ ...army, groups: groups.slice(0, 1), weaponStacks: [], personnel: 0 })));
  t.after(() => empty.unmount());
  assert.match(empty.container.textContent, /0jedinica.*Prvu jedinicu praviš.*Vojska još nema jedinica/);
  assertSameNode(empty.container.querySelector('.ks-army-shortage'), null);
  const full = briefOf({ ...army, groups: [groups[0], unit(3, 'infantry', [row('small_arms', 600, 600)])] });
  assert.equal(describeShortage(full, 1).text, 'Sve jedinice su popunjene.');
});

test('slaba popuna se broji; tri klika na kolonu vraćaju formacije', () => {
  const weak = { ...groups[2], capacity: [row('small_arms', 1, 10)] };
  assert.equal(countWeakUnits({ ...army, groups: [weak, groups[3]] }), 1);
  const rows = [
    { id: 2, kind: 'formation', name: '1. brigada', parentId: null, depth: 0, fill: 0.5, supply: new Map() },
    ...[[3, 0.9], [4, null], [5, 0.2]].map(([id, fill]) => ({ id, kind: 'unit', name: `${id}. bataljon`, parentId: 2, depth: 1, fill, supply: new Map([['tanks', { missing: id }]]) }))
  ];
  const first = createSort('fill');
  assert.deepEqual(sortBoardUnits(rows, first).map(({ id }) => id), [5, 3, 4], 'jedinica bez podatka je na kraju');
  assert.equal(sortBoardUnits(rows, first)[0].parentName, '1. brigada');
  assert.deepEqual(sortBoardUnits(rows, nextSort(null, 'tanks')).map(({ id }) => id), [5, 4, 3]);
  const second = nextSort(first, 'fill');
  assert.equal(second.direction, 'desc');
  assert.equal(nextSort(second, 'fill'), null);
  assert.equal(sortBoardUnits(rows, null), rows);
  assert.equal(createSort('nepoznato'), null);
});
