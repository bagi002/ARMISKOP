import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';

const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/${name}`, import.meta.url)));
const { Routes, Route } = requireFrontend('react-router-dom');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { setModuleView } = load('utils/uiModules.js');
const Shell = load('components/shell/GameShell.jsx').default;
const StatePage = load('pages/SimulationStatePage.jsx').default;
const CityPage = load('pages/SimulationCityPage.jsx').default;
const { resolveStateDeskBackLink } = load('utils/stateDeskUi.js');
const h = React.createElement;
const PARTIE = '/simulations/7';
const STATES_PATH = '/simulations/:simulationId/states/:stateId';
const CITY_PATH = '/simulations/:simulationId/cities/:cityId';
const states = [
  { id: 5, playerId: 1, confederationId: 8, name: 'Republika Primorje', color: '#4786AD', territoryKm2: 920, canManage: true, canChangeCapital: true },
  { id: 6, playerId: 1, name: 'Država u egzilu', color: '#AA634E', territoryKm2: 0, isExile: true, canManage: true },
  { id: 7, playerId: 2, name: 'Tuđa država', color: '#B9A25A' },
  { id: 8, playerId: 2, name: 'Konfederacija', color: '#69597A', isConfederation: true, members: [{ id: 5 }] }
];
const factory = (id, name) => ({
  id, name, cityId: 13, cityName: 'Lučki grad', stateId: 5, stateName: states[0].name, xp: id * 10,
  workers: 300, capacity: 400, profit: 450, level: 1, xpDecay: 1, staffingPercent: 75, costFactors: {}
});
const factories = [factory(24, 'Željezara'), factory(25, 'Brodogradilište')];
const city = {
  id: 13, stateId: 5, name: 'Lučki grad', stateName: states[0].name, stateColor: states[0].color,
  population: 12000, infrastructure: 9, factoryCount: 2, factories, cell: 1, isCapital: true
};
const secondCity = { ...city, id: 14, name: 'Varoš', isCapital: false, cell: 2, population: 5000 };
const map = { map: { cols: 3, rows: 2, landCells: [0, 1, 2, 3, 4, 5], holders: [5, 5, 5, 7, 7, 8], officials: [5, 5, 5, 7, 7, 8], anchors: {} }, states, cities: [city, secondCity] };

async function openState(t, mode, options = {}) {
  const simulation = { id: 7, mode, name: 'Partija', turnNumber: 9, currentMonth: 3, startYear: 1960, players: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Milan' }], states };
  const originalFetch = globalThis.fetch;
  const calls = [];
  const ledger = { year: 1960, hasData: false, items: [] };
  const finance = {
    state: { id: 5, budget: 15000 }, turnNumber: 9, balance: {}, expenses: {},
    incomeForecast: { items: [] }, obligations: { items: [] },
    years: { income: [ledger], expense: [ledger] }
  };
  const government = { turnNumber: 9, posts: [], pendingDecisions: [] };
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname.replace('/api' + PARTIE, '');
    const [, stateId, section] = /^\/states\/(\d+)\/(economy|finances|government)$/.exec(path) ?? [];
    calls.push(path);
    let data;
    if (!path) data = simulation;
    else if (path === '/multiplayer/status') data = { turnNumber: 9, players: [{ id: 1, ready: false }], proposals: [] };
    else if (path === '/multiplayer/command-summary') data = { stateIds: [5, 6], counts: { incomingOffers: 2 } };
    else if (path === '/map') data = map;
    else if (path === '/wars') data = { wars: [] };
    else if (path === '/statistics') data = { states: [] };
    else if (path === '/pending-decisions/open') data = { pending: [] };
    else if (path.includes('/compare/')) data = { turnNumber: 6, own: { ...states[0], agreements: [] }, other: { stateId: 7, agreements: [] }, relationHistory: [] };
    else if (path.startsWith('/diplomacy/states/')) data = { state: states[0], states, relations: [] };
    else if (path.startsWith('/diplomacy')) data = { states, relations: [], treaties: [], offers: [] };
    else if (path === '/cities/13') data = { city, simulation, universities: [], universityCosts: { canBuild: false }, nationalities: { total: 0, entries: [] }, costs: { factoryBuildCost: 9000 } };
    else if (section === 'government') data = government;
    else if (section === 'finances') data = { ...finance, state: states.find(({ id }) => String(id) === stateId) };
    else if (section === 'economy' && !(stateId === '5' && options.fail?.())) {
      const cities = stateId === '5' ? [city, secondCity] : [];
      data = {
        state: { ...states.find(({ id }) => String(id) === stateId), population: cities.length ? 17000 : 0,
          cityCount: cities.length, budget: 15000 }, simulation, cities, factories: cities.length ? factories : [],
        nationalities: { total: 0, entries: [] }, limits: { maxFactoryXpPerAction: 500 }, armies: []
      };
    }
    return new Response(JSON.stringify({ data, message: 'Zapis nije dostupan.' }), { status: data ? 200 : 404 });
  };
  const routes = h(Routes, null, h(Route, { path: STATES_PATH, element: h(StatePage) }), h(Route, { path: CITY_PATH, element: h(CityPage) }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Shell, { simulationId: 7 }, routes)),
    { path: PARTIE + (options.path ?? '/states/5') });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    setModuleView('state', 'komanda');
  });
  return Object.assign(view, { calls });
}

function button(container, label) {
  const element = findButton(container, label);
  assert.ok(element, label);
  return element;
}

function link(container, label) {
  const element = [...container.querySelectorAll('a')].find((entry) => entry.textContent === label);
  assert.ok(element, label);
  return element;
}

for (const mode of ['single_player', 'multiplayer']) {
  test(`${mode}: Pregled vodi u grad i Narod, a povratak zadržava filter i fokus`, async (t) => {
    const view = await openState(t, mode);
    const { container } = view;
    assert.match(container.querySelector('.ks-development').textContent, /Razvoj države: Stanovnici/);
    assert.ok(!container.querySelector('.so-minimap'), 'karta je na Središtu i na Mapi, ne i na Pregledu');
    assert.match(container.querySelector('.ks-strip').textContent, /Republika Primorje/);
    assert.doesNotMatch(container.querySelector('.ks-strip').textContent, /Narod/);
    assert.ok(link(container.querySelector('.ks-destinations'), 'Narod'));
    assert.match(container.querySelector('.so-queue').textContent, /Sve države koje vodiš/);
    await click(button(container, 'Otvori gradove'));
    await click(button(container.querySelector('.ks-territory-registry'), 'Glavni grad'));
    await click(link(container.querySelector('.ks-territory-registry'), 'Lučki grad'));
    assert.equal(view.location.pathname, PARTIE + '/cities/13');
    await click(link(container, 'Nazad na gradove države'));
    const params = new URLSearchParams(view.location.search);
    assert.equal(params.get('filter'), 'capital');
    assert.equal(params.get('city'), '13');
    assert.ok(!container.querySelector('.ks-territory-registry').textContent.includes('Varoš'));
    assertSameNode(document.activeElement, link(container.querySelector('.ks-territory-registry'), 'Lučki grad'));
    await click(button(container, 'Stanovništvo i obrazovanje'));
    assert.equal(new URLSearchParams(view.location.search).get('tab'), 'people');
    const people = container.querySelector('.ks-people-desk');
    assert.equal(people.querySelectorAll('.ks-people-scroll').length, 2);
    assert.match(people.textContent, /Stanovništvo.*Obrazovanje.*Grad za univerzitet/);
    const peopleTable = people.querySelector('.ks-people-table');
    const pickButtons = peopleTable.querySelectorAll('.ks-people-pick');
    assert.equal(pickButtons.length, 2);
    const bodyRows = () => peopleTable.querySelector('tbody').querySelectorAll('tr');
    const secondCityRow = bodyRows().find((row) => row.textContent.includes('Varoš'));
    assert.ok(secondCityRow);
    await click(secondCityRow.querySelector('.ks-people-pick'));
    assert.equal(new URLSearchParams(view.location.search).get('universityCity'), '14');
    const firstCityRow = bodyRows().find((row) => row.textContent.includes('Lučki grad'));
    await click(firstCityRow.querySelector('.ks-people-pick'));
    assert.equal(new URLSearchParams(view.location.search).get('universityCity'), '13');
    const popSort = peopleTable.querySelectorAll('.ks-people-sort').find((entry) => entry.getAttribute('data-sort') === 'population');
    await click(popSort);
    assert.match(bodyRows()[0].textContent, /Lučki grad/);
    await click(link(people, 'Otvori univerzitet'));
    assert.equal(view.location.pathname, PARTIE + '/cities/13');
    assert.equal(new URLSearchParams(view.location.search).get('tab'), 'universities');
    await click(link(container, 'Nazad na Narod'));
    assert.equal(new URLSearchParams(view.location.search).get('universityCity'), '13');
    assert.ok(container.querySelector('.ks-people-desk'));
  });
}

test('direktan spisak fabrika čuva tačnu fabriku i sortiranje, a izbor države osvježi registar', async (t) => {
  const view = await openState(t, 'multiplayer', { path: '/states/5?tab=factories&order=name%3Aasc' });
  const { container } = view;
  await click(link(container, 'Željezara'));
  assert.equal(new URLSearchParams(view.location.search).get('factory'), '24');
  assert.equal(container.querySelector('.asset-detail').getAttribute('aria-label'), 'Fabrika Željezara');
  await click(link(container, 'Nazad na fabrike države'));
  assert.equal(new URLSearchParams(view.location.search).get('order'), 'name:asc');
  assert.equal(new URLSearchParams(view.location.search).get('factory'), '24');
  assertSameNode(document.activeElement, link(container, 'Željezara'));
  await click(container.querySelector('.gs-hud-state').querySelector('button'));
  const switchLink = [...container.querySelector('.gs-hud-state').querySelectorAll('a')].find((entry) => entry.textContent.startsWith('Država u egzilu'));
  await click(switchLink);
  assert.equal(view.location.pathname, PARTIE + '/states/6');
  assert.equal(view.location.search, '?tab=factories');
  assert.match(container.textContent, /Nema fabrika/);
  assert.doesNotMatch(container.querySelector('.ks-state-work').textContent, /Željezara|Ulaganje u sve fabrike/);
  assert.ok(button(container, 'Otvori Ustanak'));
});

test('povratna adresa fabrika radi za konfederaciju i ostaje u istoj partiji', () => {
  const params = new URLSearchParams({ from: PARTIE + '/states/8?tab=factories&factory=25&order=name%3Aasc' });
  assert.equal(resolveStateDeskBackLink(params, '7', [5, 8], 13)?.to, params.get('from'));
  assert.equal(resolveStateDeskBackLink(params, '7', [5], 13), null);
  assert.equal(resolveStateDeskBackLink(params, '8', [5, 8], 13), null);
});

test('tuđa država ne otvara privatni registar', async (t) => {
  const view = await openState(t, 'multiplayer', { path: '/states/7?tab=factories' });
  assertSameNode(view.container.querySelector('.ks-state-territory'), null);
  assert.doesNotMatch(view.container.textContent, /Ulaganje u sve fabrike|Osnuj grad/);
});

test('stari direktni link za članicu konfederacije ostaje samo pregled', async (t) => {
  const { container } = await openState(t, 'multiplayer', { path: '/states/8?tab=cities' });
  assertSameNode(container.querySelector('.ks-state-territory'), null);
  assert.match(container.textContent, /Pregled budžeta konfederacije|Samo pregled/);
});

test('razvojni povratak čuva stari prikaz, gradove i adresu', async (t) => {
  setModuleView('state', 'postojeci');
  const view = await openState(t, 'single_player', { path: '/states/5?tab=cities&filter=capital&view=cards' });
  assertSameNode(view.container.querySelector('.ks-state-territory'), null);
  assert.ok(view.container.querySelector('.state-city-tiles'));
  assert.equal(view.location.search, '?tab=cities&filter=capital&view=cards');
});

test('greška prvog učitavanja ima ponovni pokušaj i ne prikazuje raniji zapis', async (t) => {
  let fail = true;
  const { container } = await openState(t, 'single_player', { fail: () => fail });
  assertSameNode(container.querySelector('.ks-state-work'), null);
  assert.match(container.textContent, /Država nije dostupna/);
  fail = false;
  await click(button(container, 'Pokušaj ponovo'));
  assert.ok(container.querySelector('.ks-state-work'));
});
