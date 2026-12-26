import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Brze radnje zavise od prikaza (REQ-SW-1469, Issue #1088), a ploča na Karti je za naređenja (REQ-SW-1470, Issue #1087).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const SelectionOrders = load('components/army/formations/SelectionOrders.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/index.js');
const { countColumns, listMainActions, omitMainActions, resolveZoneActions } = load('utils/armySelectionActionsUi.js');
const { listBatchTaskActions } = load('utils/armyNodeActionsUi.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const unit = (id, parentGroupId, extra = {}) => ({
  id, type: 'unit', name: `${id}. bataljon`, parentGroupId, zone: 'active', points: 10, totalPersonnel: 500, locationName: 'Beograd',
  capacity: [{ category: 'small_arms', current: 400, maximum: 500, missing: 100, excess: 0 }], ...extra
});
const inReserve = (id) => ({ zone: 'formation', zoneOwnerGroupId: id });
const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', smallArmsCount: 50, totalWeaponCount: 50 },
  { id: 2, type: 'holding', name: '2. brigada', parentGroupId: null, zone: 'active', canAddChild: true },
  { id: 3, type: 'holding', name: '3. brigada', parentGroupId: null, zone: 'active', canAddChild: true },
  unit(21, 2), unit(22, 2, inReserve(22)), unit(31, 3)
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
      sent.push(JSON.parse(options.body));
      return reply({ ...army, batch: { applied: 1, skipped: 0, removed: [], formationId: null } });
    }
    if (pathname.endsWith('/map')) return reply({ map: null, units: [] });
    if (pathname.endsWith('/armies/1')) return reply(army);
    if (pathname.endsWith('/simulations/7')) return reply({ id: 7, name: 'Partija', states: [{ id: 1, name: 'Republika', playerId: 1 }], players, mode: 'single_player', armies: [] });
    return reply(pathname.endsWith('/status') ? { players, proposals: [] } : []);
  };
  const view = await mount(h(ConfirmProvider, null, h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) })))), { path: `/simulations/7/armies/1?view=structure${query}` });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.fetch = fetch;
  });
  const { container } = view;
  const pick = (id, ctrlKey = false) => React.act(async () => container.querySelector(`[data-tree-row="${id}"]`)
    .dispatchEvent(Object.assign(new Event('click', { bubbles: true, cancelable: true }), { button: 0, detail: 1, ctrlKey })));
  const show = (name) => click([...container.querySelector('.ks-formation-layouts').querySelectorAll('button')].find((entry) => entry.textContent.includes(name)));
  const panel = () => container.querySelector('.ks-task');
  const quick = () => [...panel().querySelector('.ks-task-main').querySelectorAll('button')].map((entry) => entry.querySelector('strong').textContent);
  return { container, panel, pick, quick, sent, show };
}

test('Stablo i Spisak nude sastav i popunu, a kretanje i prostor samo Karta', async (t) => {
  const { panel, pick, quick, sent, show } = await open(t);
  await pick(21);
  const wanted = ['Premjesti', 'Nova formacija', 'U rezervni sastav', 'Popuni', 'Modernizuj', 'Izmijeni', 'Još'];
  for (const name of ['Stablo', 'Spisak']) {
    await show(name);
    assert.deepEqual(quick(), wanted, name);
    assertSameNode(findButton(panel(), 'Kreni') ?? null, null, name);
    assert.doesNotMatch(panel().textContent, /Zadaj prostor|Podređeni/, name);
    assert.match(panel().textContent, /Naoružanje i popuna.*Položaj/, name);
  }
  await click(findButton(panel(), 'Popuni'));
  await click(findButton(panel(), 'Modernizuj'));
  assert.deepEqual(sent, [{ action: 'refill', groupIds: [21] }, { action: 'upgrade', groupIds: [21] }]);
  await show('Karta');
  assert.deepEqual(quick(), ['Premjesti', 'Zadaj prostor', 'Nova formacija', 'U rezervni sastav', 'Još']);
  assert.match(panel().textContent, /Naređenja/);
  assert.doesNotMatch(panel().textContent, /Naoružanje i popuna|Podređeni/, 'ploča na Karti nema popunu ni podređene');
  await click(findButton(panel(), 'Još'));
  assertSameNode(findButton(panel(), 'Prebaci u rezervni sastav') ?? null, null, 'brza radnja se ne ponavlja');
  await click(findButton(panel(), 'Popuna, elitnost i automatska popuna'));
  assert.equal(panel().querySelector('h2').textContent, 'Popuna');
  assert.ok(findButton(panel(), 'Popuni iz Rezerve'), 'popuna je na Karti i dalje dostupna');
  await click(findButton(panel(), 'Izbor'));
  assertSameNode(panel().querySelector('.ks-formation-supply'), null);
});

test('mješoviti izbor nudi oba smjera sastava i traži potvrdu', async (t) => {
  const { container, panel, pick, quick, sent } = await open(t);
  await pick(21);
  await pick(22, true);
  assert.deepEqual(quick(), ['Premjesti', 'Nova formacija', 'U rezervni sastav', 'Aktiviraj', 'Popuni', 'Modernizuj', 'Još']);
  await click(findButton(panel(), 'Aktiviraj'));
  assert.deepEqual(sent, [], 'bez potvrde se ništa ne šalje');
  const dialog = globalThis.document.querySelector('[role="alertdialog"], [role="dialog"]') ?? container;
  assert.match(dialog.textContent, /Aktivirati jedinice: 1\?/);
  await click(findButton(dialog, 'Potvrdi'));
  assert.deepEqual(sent, [{ action: 'formation', groupIds: [21, 22], formationAction: 'activate' }]);
});

test('sastav se nudi samo u smjeru koji izbor može, a „Još“ ne ponavlja brze radnje', () => {
  const active = unit(1, null);
  const reserve = unit(2, null, inReserve(2));
  const keys = (units, node) => resolveZoneActions({ units, node }).map(({ key, error }) => (error ? `${key}!` : key));
  assert.deepEqual(keys([active], active), ['reserve']);
  assert.deepEqual(keys([reserve], reserve), ['activate']);
  assert.deepEqual(keys([active, reserve]), ['reserve', 'activate']);
  assert.deepEqual(keys([{ ...reserve, zonePhase: 'entering' }]), ['reserve!']);
  const inside = { ...reserve, zoneOwnerGroupId: 5 };
  assert.deepEqual(keys([inside], inside), ['reserve!'], 'jedinica pod rezervnom formacijom se ne aktivira sama');
  const holding = { id: 5, type: 'holding', zone: 'active' };
  assert.deepEqual(resolveZoneActions({ units: [active, reserve], node: holding }).map(({ key, byNode }) => [key, byNode]), [['reserve', true], ['activate', false]]);
  const summary = { units: [active], missing: 0, supply: [] };
  const actions = listMainActions({ index: { groupsById: new Map([[1, { id: 1, branchKind: 'ground' }]]) }, roots: [1], rows: [], area: {}, hasMap: true, isMap: true, summary });
  assert.ok(['move', 'area', 'create'].every((key) => actions.find((entry) => entry.key === key).error), 'vid vojske se ne premješta');
  const more = omitMainActions(listBatchTaskActions({ onUpgrade() {}, onOpenProcurement() {} }), [{ key: 'upgrade' }]);
  assert.deepEqual(more.flatMap(({ items }) => items.map(({ key }) => key)), ['procurement']);
  assert.deepEqual([4, 5, 6, 7, 8].map(countColumns), [4, 3, 3, 4, 4]);
});

test('naređenje na Karti kaže sljedeći korak, a garnizon se bira i iz spiska gradova', async (t) => {
  const node = { id: 21, armyId: 1, type: 'unit', name: '21. bataljon', stateId: 1, x: 1, y: 1 };
  const issued = [];
  const orders = (pending) => h(SelectionOrders, {
    simulationId: 7, isSaving: false, onCenter() {},
    formations: {
      fieldReturn: [], positions: null, stateIds: new Set([1]), summary: { units: [unit(21, 2)], cities: ['Beograd'], center: null },
      mapState: { record: { map: {}, cities: [{ id: 4, name: 'Niš', stateId: 1 }] } },
      mapUnits: { nodes: [node], commandable: [node], pending, hint: pending ? 'Klikni grad za garnizon.' : null, startOrder() {}, cancelPending() {}, issue: (order) => issued.push(order) }
    }
  });
  let setPending;
  const Screen = () => {
    const [pending, change] = React.useState(null);
    setPending = change;
    return orders(pending);
  };
  const view = await mount(h(Screen));
  t.after(() => view.unmount());
  const step = () => view.container.querySelector('.ks-order-step');
  assert.match(step().textContent, /Izaberi naređenje, pa klikni cilj na karti/);
  for (const label of ['Kreni', 'Napadni', 'Garnizon']) assert.ok(findButton(view.container, label), label);
  await React.act(async () => setPending({ type: 'garrison' }));
  assert.match(step().textContent, /Klikni grad za garnizon\. Možeš ga izabrati i u spisku ispod/);
  assert.match(step().getAttribute('class'), /is-active/);
  const form = view.container.querySelector('form');
  assert.match(form.getAttribute('class'), /is-active/);
  const select = form.querySelector('select');
  select.value = '4';
  await React.act(async () => select.dispatchEvent(new Event('change', { bubbles: true })));
  await React.act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  assert.deepEqual(issued, [{ type: 'garrison', targetCityId: 4 }]);
});
