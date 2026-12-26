import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Stablo organizacije u Rasporedu (REQ-SW-1370, Issue-i #951 i #892).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { buildArmyTree, filterRowsByBranch, listBranchViews, measureTree, resolveCardFlag, resolveEdgeStep } = load('utils/armyTreeUi.js');
const { resolvePlace } = load('components/army/tree/ArmyTreeHover.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const unit = (id, parentGroupId, current = 500) => ({
  id, type: 'unit', name: `${id}. bataljon`, parentGroupId, zone: 'active', points: 10, totalPersonnel: 500, totalWeaponCount: current, locationName: 'Beograd',
  fillRatio: current / 500, capacity: [{ category: 'small_arms', current, maximum: 500, missing: 500 - current, excess: 0 }]
});
const holding = (id, name, parentGroupId, extra = {}) => ({ id, type: 'holding', name, parentGroupId, zone: 'active', canAddChild: true, ...extra });
const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', smallArmsCount: 50, totalWeaponCount: 50 },
  holding(1, 'KoV', null, { branchKind: 'ground' }), holding(2, '2. brigada', 1), holding(3, '3. brigada', 1),
  unit(21, 2), unit(22, 2, 200), unit(31, 3),
  holding(5, 'RV i PVO', null, { branchKind: 'air' }), holding(6, '1. puk', 5), unit(61, 6)
];
const army = { id: 1, simulationId: 7, name: 'Vojska', stateId: 1, stateName: 'Republika', defaultGroupId: 9, groups, weaponStacks: [], hasMap: true };

async function open(t, query = '') {
  const fetch = globalThis.fetch;
  const sent = [];
  const players = [{ id: 1, name: 'Prvi' }];
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url, options = {}) => {
    const { pathname } = new URL(url);
    const reply = (data) => new Response(JSON.stringify({ data }));
    if (pathname.endsWith('/groups/batch')) {
      sent.push(JSON.parse(options.body));
      return reply({ ...army, batch: { applied: 1, skipped: 0, removed: [], formationId: 3 } });
    }
    if (pathname.endsWith('/map')) return reply({ map: null, units: [] });
    if (pathname.endsWith('/armies/1')) return reply(army);
    if (pathname.endsWith('/simulations/7')) return reply({ id: 7, name: 'Partija', states: [{ id: 1, name: 'Republika', playerId: 1 }], players, mode: 'single_player', armies: [] });
    return reply(pathname.endsWith('/status') ? { players, proposals: [] } : []);
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) }))), { path: `/simulations/7/armies/1?view=structure${query}` });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.fetch = fetch;
  });
  const { container } = view;
  const card = (id) => container.querySelector(`[data-tree-row="${id}"]`);
  const isSelected = (id) => card(id).getAttribute('class').includes('is-selected');
  const params = () => new URLSearchParams(view.location.search);
  const fire = (element, type, extra = {}) => React.act(async () => element.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), extra)));
  const scrolled = [];
  const drag = async (source, target, clientX = 400) => {
    const dataTransfer = { setData() {}, effectAllowed: '' };
    Object.assign(container.querySelector('.ks-tree-scroll'), {
      getBoundingClientRect: () => ({ left: 0, right: 1000, top: 0, bottom: 600 }), scrollBy: (x, y) => scrolled.push([x, y])
    });
    await fire(source, 'dragstart', { dataTransfer });
    await fire(target, 'dragover', { dataTransfer, clientX, clientY: 300 });
    await fire(target, 'drop', { dataTransfer });
  };
  return { view, container, card, isSelected, params, fire, drag, scrolled, sent };
}

test('Raspored otvara cijelo stablo; stara adresa šeme vodi na njega', async (t) => {
  for (const query of ['', '&layout=chart']) {
    await t.test(query || 'bez izbora', async (t) => {
      const { container, card } = await open(t, query);
      assert.ok(container.querySelector('.ks-tree-scroll'));
      for (const id of [1, 2, 3, 21, 22, 31, 5, 6, 61]) assert.ok(card(id), `kartica ${id}`);
      assert.match(container.querySelector('.ks-tree-top').textContent, /Vojska4 jed\..*Rezerva50 kom/);
      assert.match(card(2).textContent, /2\. BRIGADA.*2 jed\./);
      assert.match(card(22).textContent, /40%22\. BATALJONslaba popuna/);
      assert.match(container.querySelector('.ks-formation-army').textContent, /Cijela vojska.*Prostorna provjera/);
    });
  }
});

test('klik i Ctrl biraju kartice, ploča prati izbor, a dvoklik otvara naoružanje', async (t) => {
  const { container, card, isSelected, params, fire } = await open(t);
  const panel = () => container.querySelector('.ks-formation-selection').textContent;
  await fire(card(21), 'click', { button: 0, detail: 1 });
  assert.ok(isSelected(21));
  assert.equal(params().get('node'), '21');
  assert.match(panel(), /21\. BATALJON/);
  await fire(card(31), 'click', { button: 0, detail: 1, ctrlKey: true });
  assert.ok(isSelected(21) && isSelected(31));
  assert.match(panel(), /Izabrano: jedinica 2/);
  await fire(card(61), 'contextmenu', { button: 2 });
  assert.ok(isSelected(61) && !isSelected(21), 'desni klik bira karticu i vodi na radnje');
  await fire(card(61), 'dblclick', { button: 0, detail: 2 });
  assert.deepEqual([params().get('view'), params().get('node')], ['weapons', '61']);
});

test('Kopnena vojska i skupljanje mijenjaju prikaz, a svi brojevi kartice su u okviru uz pokazivač', async (t) => {
  const { container, card, fire } = await open(t);
  const hover = () => container.querySelector('.ks-tree-hover');
  await click(findButton(container, 'Kopnena vojska'));
  assert.ok(card(21));
  assertSameNode(card(61), null);
  await click(findButton(container, 'Cijela vojska'));
  assert.ok(card(61));
  assertSameNode(findButton(container, 'Detaljno'), null);
  assert.doesNotMatch(card(22).textContent, /Beograd|500|kom| p$/, 'na kartici nema ostalih brojeva');
  card(22).getBoundingClientRect = () => ({ left: 100, right: 300, top: 200, bottom: 260 });
  await fire(card(22), 'mouseover');
  assertSameNode(hover(), null);
  await React.act(async () => new Promise((resolve) => { setTimeout(resolve, 700); }));
  assert.match(hover().textContent, /22\. BATALJONPopuna ispod.*Popuna40%.*Fali300 kom.*Naoružanje200 kom.*Poeni10.*Ljudi500.*GradBeograd/);
  await fire(card(22), 'mousedown');
  assertSameNode(hover(), null);
  await click(findButton(container, 'Skupi sve'));
  assertSameNode(card(21), null);
  await click(findButton(container, 'Raširi sve'));
  assert.ok(card(21));
});

test('prevlačenje na formaciju premješta, na prazno mjesto pravi novu, a svoja formacija ne prima', async (t) => {
  const { container, card, drag, scrolled, sent } = await open(t);
  await drag(card(21), card(3));
  assert.deepEqual(sent.at(-1), { action: 'move', moves: [{ groupId: 21, parentGroupId: 3 }], removeEmptied: false });
  await drag(card(21), container.querySelector('.ks-tree-army'));
  assert.deepEqual(sent.at(-1).moves, [{ groupId: 21, parentGroupId: null }], 'kartica vojske prima na vrh');
  await drag(card(21), container.querySelector('.ks-tree-slot'));
  assert.deepEqual(sent.at(-1), { action: 'createFormation', groupIds: [21], parentGroupId: 1 });
  const count = sent.length;
  await drag(card(22), card(2));
  await drag(card(2), card(2));
  assert.ok(scrolled.every(([x, y]) => x === 0 && y === 0), 'u sredini stablo miruje');
  await drag(card(22), card(2), 990);
  assert.ok(scrolled.at(-1)[0] > 0, 'uz desnu ivicu stablo se pomjera udesno');
  assert.equal(sent.length, count, 'svoja formacija i sama kartica ne primaju izbor');
});

test('stablo preko cijelog ekrana ima traku radnji, a Esc ga vraća prije menija pauze', async (t) => {
  const { container, card, fire, sent } = await open(t);
  const desk = () => container.querySelector('.ks-formation-desk').getAttribute('class');
  const scroll = container.querySelector('.ks-tree-scroll');
  await click(findButton(container, 'Cijeli ekran'));
  assert.match(desk(), /is-full/);
  assertSameNode(scroll, container.querySelector('.ks-tree-scroll'));
  assertSameNode(container.querySelector('.ks-tree-actions'), null);
  await fire(card(21), 'click', { button: 0, detail: 1 });
  const bar = container.querySelector('.ks-tree-actions');
  assert.match(bar.textContent, /21\. BATALJON.*Popuna 100%.*Nova formacija.*Izmijeni.*Poništi izbor/);
  const target = bar.querySelector('select');
  assert.equal([...target.querySelectorAll('option')].some(({ textContent }) => textContent.startsWith('2. BRIGADA')), false, 'svoja formacija nije ponuđena');
  target.value = '3';
  await fire(target, 'change');
  await click(findButton(bar, 'Prebaci'));
  assert.deepEqual(sent.at(-1), { action: 'move', moves: [{ groupId: 21, parentGroupId: 3 }], removeEmptied: false });
  let reachedShell = false;
  const shell = () => { reachedShell = true; };
  globalThis.addEventListener('keydown', shell);
  t.after(() => globalThis.removeEventListener('keydown', shell));
  await fire(card(21), 'keydown', { key: 'Escape' });
  assert.doesNotMatch(desk(), /is-full/);
  assert.equal(reachedShell, false);
  assert.match(container.querySelector('.ks-formation-selection').textContent, /21\. BATALJON/);
});

test('pravila stabla: vidovi, stupci i jedna oznaka po kartici', () => {
  const row = (id, parentId, kind, depth, group = {}) => ({ id, parentId, kind, depth, group, fill: 1, missing: 0, unitCount: 1, childCount: 2, distance: null });
  const rows = [row(1, null, 'branch', 0, { branchKind: 'ground' }), row(2, 1, 'formation', 1), row(21, 2, 'unit', 2), row(5, null, 'branch', 0, { branchKind: 'air' }), row(6, 5, 'formation', 1)];
  assert.deepEqual(listBranchViews(rows).map(({ key }) => key), ['all', 'ground', 'air']);
  assert.deepEqual(listBranchViews(rows.slice(0, 3)), []);
  assert.deepEqual(filterRowsByBranch(rows, 'ground').map(({ id }) => id), [1, 2, 21]);
  const tree = buildArmyTree(rows);
  assert.deepEqual(measureTree(tree), { columns: 2, slots: 2 });
  assert.equal(measureTree(tree, new Set([1])).columns, 2);
  assert.equal(resolveCardFlag({ ...rows[2], fill: 0.5, group: { engagedBattleId: 4 } }).label, 'u bici');
  assert.equal(resolveCardFlag({ ...rows[2], fill: 0.5 }).label, 'slaba popuna');
  assert.equal(resolveCardFlag({ ...rows[2], distance: 900 }).tone, 'flag-far');
  assert.equal(resolveCardFlag(rows[2]), null);
  assert.equal(resolveCardFlag({ ...rows[2], group: { zone: 'formation' } }), null, 'rezervni sastav već nosi katanac na simbolu');
  assert.deepEqual([resolveEdgeStep(10, 0, 900) < 0, resolveEdgeStep(450, 0, 900), resolveEdgeStep(890, 0, 900) > 0], [true, 0, true]);
  const screen = { innerWidth: 1920, innerHeight: 1080 };
  assert.deepEqual(resolvePlace({ left: 100, right: 300, top: 200, bottom: 260 }, screen), { left: 308, top: 200 });
  assert.deepEqual(resolvePlace({ left: 1700, right: 1900, top: 900, bottom: 960 }, screen), { left: 1422, bottom: 120 });
});
