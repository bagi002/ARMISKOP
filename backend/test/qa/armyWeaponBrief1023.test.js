import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Naoružanje sa jasnim sljedećim korakom (REQ-SW-1435, Issue #1023): nalaz, kategorije, zamjena jačim i najslabije jedinice.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const WeaponBrief = load('components/army/weapons/WeaponBrief.jsx').default;
const ArmyTreeNav = load('components/army/ArmyTreeNav.jsx').default;
const { buildWeaponBrief, listNodeUnits, listWeakestUnits } = load('utils/armyWeaponBriefUi.js');
const { buildArmyStructureIndex, resolveArmyRootNode } = load('utils/armyCommandCenterUi.js');
const { buildNodeFormation } = load('utils/armyNodeFormationUi.js');
const { buildShortageBrief } = load('utils/armyBriefUi.js');
const { buildUnitShortage } = load('utils/armyUnitShortageUi.js');
const h = React.createElement;

const row = (category, current, maximum) => ({ category, current, maximum, missing: Math.max(0, maximum - current), excess: Math.max(0, current - maximum) });
const stack = (id, category, quantity, attack, extra = {}) => ({ id, name: `Model ${id}`, category, quantity, attack, defense: 0, health: 0, transitKind: null, ...extra });
const unit = (id, parentGroupId, fillRatio, capacity, weaponStacks, extra = {}) => ({ id, name: `${id}. bataljon`, type: 'unit', parentGroupId, fillRatio, capacity, weaponStacks, zone: 'active', zonePhase: null, ...extra });

function makeArmy({ reserve = [], rifles = 600, tanks = 40, phase = null } = {}) {
  const groups = [
    { id: 1, name: 'Rezerva', type: 'unit', isDefault: true, parentGroupId: null, zone: 'reserve', weaponStacks: reserve,
      tankCount: reserve.filter(({ category }) => category === 'tanks').reduce((sum, { quantity }) => sum + quantity, 0),
      smallArmsCount: reserve.filter(({ category }) => category === 'small_arms').reduce((sum, { quantity }) => sum + quantity, 0) },
    { id: 2, name: '1. brigada', type: 'holding', parentGroupId: null, zone: 'active', tankCount: tanks, smallArmsCount: 1200, totalWeaponCount: 1200 + tanks },
    unit(3, 2, tanks / 60, [row('small_arms', 600, 600), row('tanks', tanks, 60)], [stack(31, 'small_arms', 600, 3), stack(32, 'tanks', tanks, 90)], { tankCount: tanks, zonePhase: phase }),
    unit(4, 2, rifles / 600, [row('small_arms', rifles, 600)], [stack(41, 'small_arms', rifles, 6)], { smallArmsCount: rifles }),
    unit(5, null, null, [], [])
  ];
  return { id: 1, name: 'Vojska', groups, defaultGroupId: 1, weaponStacks: reserve, tankCount: tanks, smallArmsCount: 1200 };
}

function setup(army, nodeId = 2, incoming = {}) {
  const index = buildArmyStructureIndex(army.groups);
  const rootNode = resolveArmyRootNode(army);
  const node = nodeId === null ? rootNode : index.groupsById.get(nodeId);
  const incomingByNode = new Map([[rootNode.id, incoming], ...army.groups.map((group) => [group.id, group.isDefault ? incoming : {}])]);
  return { army, index, node, rootNode, formation: buildNodeFormation(index, node), incomingByNode };
}
const briefOf = (options, nodeId, incoming) => buildWeaponBrief(setup(makeArmy(options), nodeId, incoming));

test('nalaz nudi popunu dok Rezerva ima šta fali, zatim zamjenu jačim, pa narudžbu', () => {
  const refill = briefOf({ reserve: [stack(11, 'tanks', 5, 90)] });
  assert.equal(refill.finding.action, 'refill');
  assert.match(refill.finding.text, /Fali 20 tenkova, a Rezerva odmah može dati 5\./);
  assert.equal(refill.finding.note, '');
  assert.equal(briefOf({ rifles: 300, reserve: [stack(12, 'small_arms', 300, 6)] }).finding.note, 'Fali 20 tenkova, a toga u Rezervi nema.');

  const upgrade = briefOf({ reserve: [stack(12, 'small_arms', 100, 9)] });
  assert.equal(upgrade.finding.action, 'upgrade');
  assert.match(upgrade.finding.text, /Fali 20 tenkova, a toga u Rezervi nema\. Rezerva ima jače naoružanje za 100 komada\./);

  const order = briefOf({});
  assert.equal(order.finding.action, 'order');
  assert.equal(order.finding.category.value, 'tanks');

  const ordered = briefOf({}, 2, { tankCount: 20 });
  assert.equal(ordered.finding.action, null);
  assert.match(ordered.finding.text, /Fali 20 tenkova, ali je sve već naručeno/);

  assert.match(briefOf({ tanks: 60 }).finding.text, /Sve je popunjeno/);
  assert.match(briefOf({}, 5).finding.text, /nema propisanu popunu/);
});

test('jedinica koja mijenja sastav čeka: nema dugmeta koje ne bi uradilo ništa', () => {
  const { finding, rows } = briefOf({ reserve: [stack(11, 'tanks', 5, 200)], phase: 'forming' }, 3);
  assert.equal(finding.action, 'order', 'preostalih 15 tenkova se može naručiti');
  assert.equal(rows.find(({ value }) => value === 'tanks').refillable, 0);
  assert.equal(rows.find(({ value }) => value === 'tanks').upgrade, null);
  const covered = briefOf({ reserve: [stack(11, 'tanks', 50, 200)], phase: 'forming' }, 3).finding;
  assert.equal(covered.action, null);
  assert.match(covered.text, /čeka da se završi promjena sastava/);
  // U brigadi druga jedinica može dobiti jače puške; tenkovi postoje, pa se ne smije reći da ih nema.
  const mixed = briefOf({ reserve: [stack(11, 'tanks', 50, 200), stack(12, 'small_arms', 100, 9)], phase: 'forming' }).finding;
  assert.equal(mixed.action, 'upgrade');
  assert.doesNotMatch(mixed.text, /toga u Rezervi nema/);
});

test('manjak je isti kao na Pregledu i u Nabavci, a oprema u prevozu se ne nudi', () => {
  const army = makeArmy({ reserve: [stack(11, 'tanks', 5, 90), stack(12, 'tanks', 4, 90, { transitKind: 'to_reserve' })] });
  const incoming = { tankCount: 3 };
  const { rows } = buildWeaponBrief(setup(army, null, incoming));
  const shortage = buildUnitShortage(army, incoming);
  const overview = buildShortageBrief(army, shortage, setup(army, null).formation).short;
  const pick = ({ missing, toBuy, refillable }) => [missing, toBuy, refillable];
  assert.deepEqual(overview.map(({ value }) => value), ['tanks']);
  assert.deepEqual(pick(rows.find(({ value }) => value === 'tanks')), pick(overview[0]));
  assert.deepEqual(pick(overview[0]), [20, 8, 5]);
});

test('red kategorije ima najslabije i najjače naoružanje čvora i zamjenu samo jačim', () => {
  const rifles = briefOf({ reserve: [stack(12, 'small_arms', 100, 9), stack(13, 'small_arms', 500, 4.5)] }).rows.find(({ value }) => value === 'small_arms');
  assert.deepEqual([rifles.weakest.name, rifles.strongest.name], ['Model 31', 'Model 41']);
  assert.deepEqual(rifles.upgrade.swaps.map(({ from, to, quantity, unitCount }) => [from.name, to.name, quantity, unitCount]), [['Model 31', 'Model 13', 500, 1], ['Model 31', 'Model 12', 100, 1]]);
  assert.ok(Math.abs(rifles.upgrade.gain - (100 * 6 + 500 * 1.5) / 3) < 1e-6);
});

test('Rezerva kaže koliko odmah može u jedinice i popunjava cijelu vojsku', () => {
  const { finding } = briefOf({ reserve: [stack(11, 'tanks', 5, 90)] }, 1);
  assert.deepEqual([finding.action, finding.scope, finding.count], ['refill', 'army', 5]);
  assert.deepEqual(listNodeUnits(setup(makeArmy()).index, { isDefault: true, type: 'unit' }), []);
  assert.equal(briefOf({ reserve: [stack(12, 'small_arms', 10, 1)] }, 1).finding.action, null);
});

async function mountBrief(options, calls, { nodeId = 2, resolveOrderLink = (category) => `/nabavka?category=${category}` } = {}) {
  const { army, index, node, rootNode, formation, incomingByNode } = setup(makeArmy(options), nodeId);
  return mount(h(WeaponBrief, {
    army, commandCenter: { index, rootNode, selectedNode: node }, formation, incomingByNode, resolveOrderLink, activeCategory: 'all', onSelectCategory: (key) => calls.push(['cat', key]),
    nodeActions: { onRefillNode: (target, category) => calls.push(['refill', target.id, category]), onUpgradeNode: async (target, category) => calls.push(['upgrade', target.id, category]) }
  }));
}

test('zamjena jačim prvo pokaže poene i traži potvrdu', async (t) => {
  const calls = [];
  const view = await mountBrief({ tanks: 60, reserve: [stack(12, 'small_arms', 100, 9)] }, calls);
  t.after(() => view.unmount());
  await click(findButton(view.container, 'Zamijeni 100'));
  assert.equal(calls.length, 0, 'ništa se ne mijenja prije potvrde');
  assert.match(view.container.textContent, /100 kom.*Model 31.*Model 12.*u 1 jedinici.*\+200 poena/);
  await click(findButton(view.container, 'Odustani'));
  assert.doesNotMatch(view.container.textContent, /Zamjena jačim naoružanjem/);
  await click(findButton(view.container, 'Zamijeni 100'));
  await click(findButton(view.container, 'Zamijeni (+200 poena)'));
  assert.deepEqual(calls, [['upgrade', 2, 'small_arms']]);
});

test('popuna i izbor kategorije rade iz istog reda, a glavna radnja je jedna', async (t) => {
  const calls = [];
  const view = await mountBrief({ reserve: [stack(11, 'tanks', 5, 90)] }, calls);
  t.after(() => view.unmount());
  assert.equal([...view.container.querySelectorAll('button')].filter((button) => /variant-primary/.test(button.getAttribute('class'))).length, 1);
  await click(findButton(view.container, 'Popuni iz Rezerve (5)'));
  await click(findButton(view.container, 'Popuni 5'));
  await click(findButton(view.container, 'Tenkovi'));
  await click(findButton(view.container, 'Sve naoružanje'));
  assert.deepEqual(calls, [['refill', 2, undefined], ['refill', 2, 'tanks'], ['cat', 'Tenkovi'], ['cat', 'all']]);
});

test('najslabije jedinice su prve, bez propisane popune na kraju, a pretraga i dalje važi', async (t) => {
  const { index, rootNode } = setup(makeArmy({ rifles: 300 }));
  assert.deepEqual(listWeakestUnits(index).map(({ group, missing }) => [group.id, missing]), [[4, 300], [3, 20], [5, 0]]);
  assert.deepEqual(listWeakestUnits(index, new Set([3])).map(({ group }) => group.id), [3]);
  const picked = [];
  const commandCenter = { index, rootNode, selectedNode: rootNode, selectedNodeId: rootNode.id, matchedGroupIds: null, expandedGroupIds: new Set(), structureSearchTerm: '', setStructureSearchTerm: () => {}, expandAll: () => {}, collapseAll: () => {}, toggleGroup: () => {}, selectNode: (id) => picked.push(id) };
  const view = await mount(h(ArmyTreeNav, { commandCenter }));
  t.after(() => view.unmount());
  await click(findButton(view.container, 'Najslabije prve'));
  const names = [...view.container.querySelectorAll('.army-tree-name')].map((name) => name.textContent);
  assert.deepEqual(names, ['Cijela vojska', 'REZERVA', '4. BATALJON1. BRIGADA', '3. BATALJON1. BRIGADA', '5. BATALJON']);
  await click(view.container.querySelectorAll('.army-tree-select')[2]);
  assert.deepEqual(picked, [4]);
});

// Issue #1137 (REQ-SW-1507): poeni i udio po kategoriji, zbir kao za cijeli čvor.
test('poeni po kategoriji: zbir i udio u jedinici, grupi i cijeloj vojsci sa Rezervom', async (t) => {
  const { rows, total } = briefOf({});
  const pick = (list, key) => list.find(({ value }) => value === key);
  assert.deepEqual([pick(rows, 'small_arms').points, pick(rows, 'tanks').points, total.points], [600 * 1 + 600 * 2, 40 * 30, 3000]);
  assert.deepEqual([pick(rows, 'small_arms').pointsShare, pick(rows, 'tanks').pointsShare], [60, 40]);
  assert.equal(briefOf({ reserve: [stack(11, 'tanks', 5, 90)] }).total.points, 3000, 'grupa ne broji Rezervu');
  const whole = briefOf({ reserve: [stack(11, 'tanks', 5, 90)] }, null).total;
  assert.deepEqual([whole.points, whole.hasReservePoints], [3150, true]);

  const view = await mountBrief({}, []);
  t.after(() => view.unmount());
  const column = [...view.container.querySelectorAll('.is-points')].map(({ textContent }) => textContent);
  assert.equal(column[0], 'Poeni');
  assert.ok(column.includes('1.200 40%'));
  assert.equal(column.at(-1), '3.000');
  const reserve = await mountBrief({ reserve: [stack(11, 'tanks', 5, 90)] }, [], { nodeId: 1 });
  t.after(() => reserve.unmount());
  assert.match(reserve.container.querySelector('.is-total').textContent, /^Sve naoružanje5?.*150/);
});
