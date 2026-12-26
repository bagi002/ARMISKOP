import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Ponašanje Spiska u Rasporedu i odjeljka „Promijeni sastav“ na mapi (REQ-SW-1361, REQ-SW-1363, REQ-SW-1375, Issue-i #863 i #962);
// Stablo je u armyTreeDesk951, a jedna ploča desno u armyTaskPanel1019.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Details = load('pages/SimulationArmyDetailsPage.jsx').default;
const Organization = load('components/map/MapUnitOrganization.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const unit = (id, parentGroupId) => ({
  id, type: 'unit', name: `${id}. bataljon`, parentGroupId, zone: 'active', points: 10, totalPersonnel: 500, locationName: 'Beograd',
  capacity: [{ category: 'small_arms', current: 400, maximum: 500, missing: 100, excess: 0 }]
});
const groups = [
  { id: 9, type: 'unit', name: 'Rezerva', isDefault: true, parentGroupId: null, zone: 'reserve', smallArmsCount: 50, totalWeaponCount: 50 },
  { id: 2, type: 'holding', name: '2. brigada', parentGroupId: null, zone: 'active' },
  { id: 3, type: 'holding', name: '3. brigada', parentGroupId: null, zone: 'active' },
  unit(21, 2), unit(22, 2), unit(31, 3)
];
const army = { id: 1, simulationId: 7, name: 'Vojska', stateId: 1, stateName: 'Republika', defaultGroupId: 9, groups, weaponStacks: [], hasMap: true };

function mockApi(t, { mapStatus = 200 } = {}) {
  const fetch = globalThis.fetch;
  const sent = [];
  const players = [{ id: 1, name: 'Prvi' }];
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url, options = {}) => {
    const { pathname } = new URL(url);
    const reply = (data) => new Response(JSON.stringify({ data }));
    if (pathname.endsWith('/groups/batch')) {
      sent.push(JSON.parse(options.body));
      return reply({ ...army, batch: { applied: 2, skipped: 0, removed: [], formationId: 3 } });
    }
    if (pathname.endsWith('/map')) return mapStatus === 200 ? reply({ map: null, units: [] }) : new Response(JSON.stringify({ message: 'Mapa ne radi.' }), { status: mapStatus });
    if (pathname.endsWith('/armies/1')) return reply(army);
    if (pathname.endsWith('/simulations/7')) return reply({ id: 7, name: 'Partija', states: [{ id: 1, name: 'Republika', playerId: 1 }], players, mode: 'single_player', armies: [] });
    return reply(pathname.endsWith('/status') ? { players, proposals: [] } : []);
  };
  t.after(() => {
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.fetch = fetch;
  });
  return sent;
}

async function openFormations(t, { layout = 'list', ...options } = {}) {
  const sent = mockApi(t, options);
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/armies/:armyId', element: h(Details) }))), { path: `/simulations/7/armies/1?view=structure&layout=${layout}` });
  t.after(() => view.unmount());
  const rows = () => [...view.container.querySelector('.ks-formation-table').querySelector('tbody').querySelectorAll('tr')];
  // Klik na red nosi i tipku Ctrl, koju zajednički click() ne šalje.
  const pick = (name, ctrlKey = false) => React.act(async () => rows().find((entry) => entry.textContent.includes(name))
    .dispatchEvent(Object.assign(new Event('click', { bubbles: true, cancelable: true }), { button: 0, detail: 1, ctrlKey })));
  return { view, sent, rows, pick };
}

test('Spisak ima sve jedinice, stanje Rezerve i prostornu provjeru, a Stablo je na jedan klik', async (t) => {
  const { view, rows } = await openFormations(t);
  const { container } = view;
  assert.equal(rows().length, 5);
  assert.match(container.querySelector('.ks-formation-foot').textContent, /Rezerva: 50 kom/);
  assert.match(container.querySelector('.ks-formation-map').textContent, /Partija nema mapu/);
  assert.match(container.querySelector('.ks-formation-spatial').textContent, /Prostorna provjera.*traži kartu/);
  await click(findButton(container, 'Stablo'));
  assert.equal(new URLSearchParams(view.location.search).get('layout'), null);
  assert.ok(container.querySelector('.ks-tree-scroll'));
  await click(findButton(container, 'Spisak'));
  assert.equal(new URLSearchParams(view.location.search).get('layout'), 'list');
});

test('Karta ima formacije, prebacivanje izbora i sve radnje na istom mjestu; bez mape nema prijedloga', async (t) => {
  const { view, sent } = await openFormations(t, { layout: 'map' });
  const { container } = view;
  const list = () => container.querySelector('.ks-army-map-list');
  const selected = () => container.querySelector('.ks-formation-selection');
  assert.match(container.querySelector('.ks-formation-map').textContent, /Partija nema mapu/);
  const entry = container.querySelector('.ks-task-entry');
  assert.match(entry.textContent, /Reorganizacija.*Prijedlog traži kartu/);
  assert.ok(entry.hasAttribute('disabled'), 'bez karte nema prijedloga');
  assert.ok(!findButton(list(), 'Prebaci ovdje'), 'bez izbora nema cilja');
  await click(findButton(list(), '2. BRIGADA'));
  assert.match(selected().textContent, /2\. BRIGADA.*Jedinica2/);
  await click(findButton(selected(), 'Formacije'));
  assert.match(list().textContent, /2\. BRIGADA.*Radnje ›/, 'izbor ostaje i u spisku formacija');
  await click(findButton(list(), 'Prebaci ovdje'));
  assert.deepEqual(sent.at(-1), { action: 'move', moves: [{ groupId: 2, parentGroupId: 3 }], removeEmptied: false });
  await click(findButton(container, 'Spisak'));
  assert.equal(new URLSearchParams(view.location.search).get('layout'), 'list');
  assert.match(selected().querySelector('h2').textContent, /2\. BRIGADA/, 'izbor ostaje isti');
});

test('više izabranih jedinica jednim zahtjevom prelazi u drugu i u novu formaciju', async (t) => {
  const { view, sent, pick } = await openFormations(t);
  const { container } = view;
  await pick('21. BATALJON');
  assert.equal(new URLSearchParams(view.location.search).get('node'), '21');
  await pick('22. BATALJON', true);
  const panel = () => container.querySelector('.ks-formation-selection');
  assert.match(panel().textContent, /Izabrano: jedinica 2/);
  assert.match(panel().textContent, /Puške8001\.00020050/);
  await click(findButton(panel(), 'Premjesti'));
  const target = [...container.querySelector('.ks-formation-targets').querySelectorAll('li')].find((entry) => entry.textContent.includes('3. BRIGADA'));
  await click(findButton(target, 'Prebaci'));
  assert.deepEqual(sent.at(-1), { action: 'move', moves: [{ groupId: 21, parentGroupId: 3 }, { groupId: 22, parentGroupId: 3 }], removeEmptied: false });
  await click(findButton(panel(), 'Popuni'));
  assert.deepEqual(sent.at(-1), { action: 'refill', groupIds: [21, 22] });
  assert.match(panel().textContent, /Položaj.*Beograd/);
});

test('greška mape ne zaustavlja spisak', async (t) => {
  const { view, pick } = await openFormations(t, { mapStatus: 500 });
  assert.match(view.container.querySelector('.ks-formation-map').textContent, /Karta nije učitana.*Mapa ne radi/);
  await pick('2. BRIGADA');
  assert.match(view.container.querySelector('.ks-formation-selection').querySelector('h2').textContent, /2\. BRIGADA/);
  for (const label of ['Izmijeni', 'Modernizuj']) assert.ok(findButton(view.container.querySelector('.ks-formation-selection'), label), `brza radnja „${label}“`);
  await click(findButton(view.container, 'Još'));
  for (const label of ['Nova podgrupa', 'Pretvori u jedinicu', 'Prebaci u drugu vojsku', 'Cijelo naoružanje', 'Obriši čvor']) {
    assert.ok(findButton(view.container, label), `radnja „${label}“ ostaje dostupna`);
  }
});

test('glavna mapa učitava vojsku tek kad se sastav otvori i osvježi jedinice poslije izmjene', async (t) => {
  const sent = mockApi(t);
  const results = [];
  const units = { selectedIds: new Set([21]), map: null, isBusy: false, runTask: async (task) => { results.push(await task()); } };
  const view = await mount(h(Organization, { simulationId: 7, armyId: 1, units }));
  t.after(() => view.unmount());
  assert.equal(findButton(view.container, 'Nova formacija od izbora') ?? null, null);
  const details = view.container.querySelector('details');
  const propsKey = Object.keys(details).find((key) => key.startsWith('__reactProps'));
  await React.act(async () => details[propsKey].onToggle({ currentTarget: { open: true } }));
  assert.match(view.container.querySelector('select').textContent, /3\. BRIGADA/);
  assert.doesNotMatch(view.container.querySelector('select').textContent, /2\. BRIGADA/);
  await click(findButton(view.container, 'Nova formacija od izbora'));
  assert.deepEqual(sent, [{ action: 'createFormation', groupIds: [21] }]);
  assert.deepEqual(results, [{ units: [], notice: 'Napravljena je formacija „3. BRIGADA“.' }]);
});
