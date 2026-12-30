import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

// Jedna ploča desno, tri vrste izbora i izbor zajednički prikazima u Rasporedu (REQ-SW-1417, Issue #1019).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const style = (name) => readFileSync(new URL(`../../../frontend/src/styles/${name}`, import.meta.url), 'utf8');
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { describeBestMode, resolveAreaError, resolveTask } = load('utils/armyTaskUi.js');
const { listTaskActions } = load('utils/armyNodeActionsUi.js');
const { resolveFrame } = load('utils/armyFormationMapUi.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const unit = (id, parentGroupId, extra = {}) => ({
  id, type: 'unit', name: `${id}. bataljon`, parentGroupId, zone: 'active', points: 10, personnel: 500, totalPersonnel: 500, locationName: 'Beograd',
  capacity: [{ category: 'small_arms', current: 400, maximum: 500, missing: 100, excess: 0 }], ...extra
});
const holding = (id, name, parentGroupId, extra = {}) => ({ id, type: 'holding', name, parentGroupId, zone: 'active', canAddChild: true, ...extra });
const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', smallArmsCount: 50, totalWeaponCount: 50 },
  holding(1, 'KoV', null, { branchKind: 'ground' }), holding(2, '2. brigada', 1), holding(3, '3. brigada', 1),
  unit(21, 2), unit(22, 2), unit(31, 3), holding(5, 'RV i PVO', null, { branchKind: 'air' }), unit(61, 5)
];
const army = { id: 1, simulationId: 7, name: 'Vojska', stateId: 1, stateName: 'Republika', defaultGroupId: 9, groups, weaponStacks: [], hasMap: true };

async function open(t, query = '') {
  const { fetch } = globalThis;
  const sent = [];
  const players = [{ id: 1, name: 'Prvi' }];
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url, options = {}) => {
    const { pathname } = new URL(url);
    const reply = (data) => new Response(JSON.stringify({ data }));
    if (pathname.endsWith('/groups/batch')) {
      const body = JSON.parse(options.body);
      sent.push(body);
      return reply({ ...army, batch: { applied: 1, skipped: 0, removed: [], formationId: body.action === 'createFormation' ? 3 : null } });
    }
    if (options.method === 'PATCH') {
      sent.push({ path: pathname, ...JSON.parse(options.body) });
      return reply(army);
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
  const panels = () => [...container.querySelectorAll('section')].filter((entry) => /\bks-task\b/.test(entry.getAttribute('class')));
  // U svakom koraku postoji tačno jedna ploča; vraća nju.
  const panel = () => {
    assert.equal(panels().length, 1, 'uvijek je otvorena tačno jedna ploča');
    return panels()[0];
  };
  const pick = (id, ctrlKey = false) => React.act(async () => container.querySelector(`[data-tree-row="${id}"]`)
    .dispatchEvent(Object.assign(new Event('click', { bubbles: true, cancelable: true }), { button: 0, detail: 1, ctrlKey })));
  const show = (name) => click([...container.querySelector('.ks-formation-layouts').querySelectorAll('button')].find((entry) => entry.textContent.includes(name)));
  const title = () => panel().querySelector('h2').textContent;
  return { container, panel, pick, sent, show, title };
}

test('prikaz, vid vojske i filteri su tri odvojena izbora, a filteri stoje iznad spiska na koji se odnose', async (t) => {
  const { container, panel, show } = await open(t);
  const head = container.querySelector('.ks-formation-head');
  const layouts = () => [...head.querySelector('.ks-formation-layouts').querySelectorAll('button')];
  assert.deepEqual(layouts().map((entry) => entry.querySelector('strong').textContent), ['Stablo', 'Karta', 'Spisak']);
  assert.ok(layouts().every((entry) => entry.querySelector('svg')), 'svaki prikaz ima svoj simbol');
  assert.match(head.querySelector('.ks-formation-scope').textContent, /Cijela vojska4 jedinica/);
  assert.equal(head.querySelector('.ks-formation-branch').querySelectorAll('button').length, 3);
  assertSameNode(head.querySelector('.ks-formation-search'), null);
  assertSameNode(panel().querySelector('.ks-formation-search'), null);
  await show('Karta');
  assert.ok(panel().querySelector('.ks-formation-search'), 'uz Kartu filteri stoje iznad spiska formacija');
  await show('Spisak');
  assert.ok(container.querySelector('.ks-formation-list').querySelector('.ks-formation-search'));
});

test('bez izbora ploča kaže šta se može, a svaka radnja ima svoju ploču i put nazad', async (t) => {
  const { panel, pick, sent, title } = await open(t);
  assert.equal(title(), 'Cijela vojska');
  assert.match(panel().textContent, /Klikni karticu.*Ctrl dodaje u izbor/);
  await pick(21);
  assert.match(title(), /21\. BATALJON/);
  const main = [...panel().querySelector('.ks-task-main').querySelectorAll('button')];
  assert.deepEqual(main.map((entry) => entry.textContent), ['Premjesti', 'Nova formacija', 'U rezervni sastav', 'Popuni', 'Modernizuj', 'Izmijeni', 'Još']);
  for (const [name, expected] of [['Premjesti', 'Premjesti'], ['Nova formacija', 'Nova formacija'], ['Još', 'Još radnji']]) {
    await click(findButton(panel(), name));
    assert.equal(title(), expected);
    assertSameNode(panel().querySelector('.ks-task-main'), null);
    await click(findButton(panel(), 'Izbor'));
    assert.match(title(), /21\. BATALJON/);
  }
  await click(findButton(panel(), 'Premjesti'));
  await press('Escape');
  assert.match(title(), /21\. BATALJON/, 'Esc vraća jedan korak');
  await click(findButton(panel(), 'Nova formacija'));
  await click(findButton(panel(), 'Izbor'));
  await click(findButton(panel(), 'Cijela vojska'));
  assert.equal(title(), 'Cijela vojska');
  assert.deepEqual(sent, [], 'otvaranje ploča ništa ne šalje');
});

test('broj ljudi se mijenja uz popunu jedne jedinice, a uzimanje od manje elitnih je u „Još“ (REQ-SW-1503)', async (t) => {
  const { panel, pick, sent } = await open(t);
  await pick(21);
  const editor = () => panel().querySelector('.army-personnel-editor');
  assert.ok(editor(), 'jedna jedinica ima izmjenu ljudstva');
  assert.ok(findButton(editor(), 'Sačuvaj').hasAttribute('disabled'), 'bez izmjene nema šta da se sačuva');
  await click(editor().querySelector('[aria-label="Više 50 ljudi"]'));
  await click(findButton(editor(), 'Sačuvaj'));
  assert.equal(sent.length, 1);
  assert.match(sent[0].path, /groups\/21$/);
  assert.equal(sent[0].personnel, 550);
  await click(findButton(panel(), 'Još'));
  const pull = findButton(panel(), 'Uzmi od manje elitnih');
  assert.ok(pull.hasAttribute('disabled'), 'Redovna jedinica nema od koga da uzme');
  await click(findButton(panel(), 'Izbor'));
  await pick(22, true);
  assertSameNode(editor(), null);
});

test('izbor jedinica, pretraga, filter i vid vojske ostaju pri prelasku Stablo, Karta, Spisak', async (t) => {
  const { container, panel, pick, show, title } = await open(t);
  const search = () => container.querySelector('.ks-formation-search').querySelector('input');
  await click(findButton(container, 'Kopnena vojska'));
  await click(findButton(container.querySelector('.ks-formation-filters'), 'Fali oprema'));
  await pick(21);
  await pick(22, true);
  const field = search();
  const props = field[Object.keys(field).find((key) => key.startsWith('__reactProps'))];
  await React.act(async () => props.onChange({ target: { value: 'bataljon' } }));
  for (const name of ['Karta', 'Spisak', 'Stablo']) {
    await show(name);
    assert.equal(title(), 'Izabrano: jedinica 2', name);
    if (name === 'Karta') await click(findButton(panel(), 'Formacije'));
    assert.equal(search().value ?? search().getAttribute('value'), 'bataljon', name);
    assert.match([...container.querySelector('.ks-formation-filters').querySelectorAll('button')].find((entry) => entry.getAttribute('aria-pressed') === 'true').textContent, /Fali oprema/, name);
    assert.equal(container.querySelector('.ks-formation-scope').querySelector('h2').textContent, 'Kopnena vojska', name);
  }
});

test('nova formacija od izbora vraća na izbor sa novom formacijom', async (t) => {
  const { panel, pick, sent, title } = await open(t);
  await pick(21);
  await click(findButton(panel(), 'Nova formacija'));
  const form = panel().querySelector('form');
  await React.act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  assert.deepEqual(sent.at(-1), { action: 'createFormation', groupIds: [21], name: '', removeEmptied: false });
  assert.match(title(), /3\. BRIGADA/);
});

test('posao ploče: jedan u svakom trenutku, a prekinuto crtanje i drugi prikaz vode na izbor', () => {
  assert.equal(resolveTask({ home: 'list', step: 'move', hasSelection: false }), 'list');
  assert.equal(resolveTask({ home: 'army', step: 'move', hasSelection: true }), 'move');
  assert.equal(resolveTask({ home: 'reorganize', hasSelection: true }), 'selection');
  assert.equal(resolveTask({ home: 'list', step: 'list', hasSelection: true }), 'list');
  assert.equal(resolveTask({ home: 'army', step: 'list', hasSelection: true }), 'selection');
  assert.equal(resolveTask({ home: 'list', step: 'more', hasSelection: true, isAreaActive: true }), 'area');
  assert.equal(resolveTask({ home: 'list', step: 'area', hasSelection: true }), 'selection');
  assert.equal(resolveTask({ home: 'list', step: 'area', hasSelection: true, hasArea: true }), 'area');
});

test('prostor ima razlog zabrane, a sve rijetke radnje čvora ostaju u „Još“', () => {
  const groupsById = new Map(groups.map((group) => [group.id, group]));
  const areaError = (roots, area = {}, hasMap = true) => resolveAreaError({ index: { groupsById }, roots, rows: [{ id: 2, unitCount: 2 }], area, hasMap });
  assert.equal(areaError([2], { isAvailable: true }), '');
  assert.match(areaError([2], {}, false), /traži kartu/);
  assert.match(areaError([2, 3]), /samo jednoj formaciji/);
  assert.match(areaError([21]), /ne pojedinačnoj jedinici/);
  const handlers = Object.fromEntries(['onEditGroup', 'onCreateChild', 'onConvertGroup', 'onGroupArmyTransfer', 'onSetGroupFormation', 'onDisbandUnit', 'onDeleteGroup', 'onPullFromLessElite', 'onConsolidateWeapons'].map((key) => [key, () => {}]));
  const keysOf = (node, childCount) => listTaskActions({ node, childCount, groups, simulationId: 7, handlers, transfer: { hasStacks: true, open() {} } }).flatMap(({ items }) => items.map(({ key }) => key));
  const unitKeys = keysOf(groupsById.get(21), 0);
  for (const key of ['edit', 'convert', 'army', 'upgrade', 'pull', 'transfer', 'consolidate', 'weapons', 'procurement', 'map', 'disband', 'delete']) assert.ok(unitKeys.includes(key), key);
  assert.ok(keysOf(groupsById.get(2), 2).includes('child'));
  assert.equal(describeBestMode([{ label: 'A', moves: [1], farBefore: 5, farAfter: 2 }, { label: 'B', moves: [1, 2], farBefore: 5, farAfter: 0 }]), 'B: 2 izmj., daleko 5 → 0');
});

test('karta ide preko cijele površine, vojska staje u dio bez ploče, a cijeli ekran nije ispod traka igre', () => {
  const points = [{ x: 400, y: 400 }, { x: 600, y: 600 }];
  const box = { x: 0, y: 0, width: 1000, height: 1000 };
  const plain = resolveFrame(points, box, 'a', 2);
  const desk = resolveFrame(points, box, 'a', 2, { top: 0.1, right: 0.25, bottom: 0 });
  assert.deepEqual([plain.x, plain.y], [500, 500]);
  assert.ok(desk.x > plain.x, 'ploča je desno, pa se vojska pomjera ulijevo');
  assert.ok(desk.y < plain.y, 'zaglavlje je gore, pa se vojska pomjera nadolje');
  const visible = 2000 / desk.zoomRatio;
  assert.ok((600 - (desk.x - visible / 2)) / visible <= 0.75, 'nijedna jedinica nije ispod ploče');
  // Završena animacija ekrana koja ostaje („both“) pravi svoj sloj i vraća stablo preko cijelog ekrana ispod traka igre.
  assert.match(style('ks-controls.css'), /\.ks-screen \{\s*animation: ks-screen-fade [^;]*backwards;/);
});
