import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { resolvePlayDeskLocation } from '../../../frontend/src/utils/playDeskNav.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const States = load('pages/SimulationStatesPage.jsx').default;
const Cities = load('pages/SimulationCitiesPage.jsx').default;
const State = load('components/state/DiplomaticStateView.jsx').default;
const City = load('pages/SimulationCityPage.jsx').default;
const Universities = load('pages/SimulationUniversitiesPage.jsx').default;
const Engineers = load('pages/SimulationEngineersPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { getModuleView, setModuleView } = load('utils/uiModules.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;
const states = [
  { id: 1, name: 'Republika', playerId: 1, startingBudgetEur: 2080, population: 2000 },
  { id: 2, name: 'Kraljevina', playerId: 2, startingBudgetEur: 9040, population: 2000 },
  { id: 3, name: 'Vl. tuđeg egzila', playerId: 2, isExile: true },
  { id: 4, name: 'Vl. vlastitog egzila', playerId: 1, isExile: true },
  { id: 5, name: 'Federacija', playerId: 1, isConfederation: true },
  { id: 6, name: 'Članica federacije', playerId: null, confederationId: 5 }
];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ivo' }, { id: 3, name: 'Posmatrač' }];
const ownCity = { id: 11, name: 'Grad slobode', stateId: 1, stateName: states[0].name, population: 2100,
  infrastructure: 2, unemploymentPercent: 6, factories: [], factoryCount: 0, lastChange: 0 };
const foreignCity = { ...ownCity, id: 12, name: 'Strani grad', stateId: 2, stateName: states[1].name };
const memberCity = { ...ownCity, id: 16, name: 'Grad članice', stateId: 6, stateName: states[5].name };
const cities = [ownCity, foreignCity, memberCity,
  ...Array.from({ length: 90 }, (_, index) => ({ ...ownCity, id: 200 + index, name: `Dodatni grad ${index + 1}` }))];
const universities = [ownCity, foreignCity, memberCity].map((city) => ({
  id: city.id + 100, cityId: city.id, name: `Univerzitet ${city.name}`, stateId: city.stateId, cityName: city.name, stateName: city.stateName, level: 2,
  profile: 'general', expectedGraduates: 2, activeGraduates: 5, upkeep: 10, progressPercent: 20
}));
const engineers = [ownCity, foreignCity].map((city) => ({
  id: city.id + 300, fullName: city.stateId === 1 ? 'Ana Savić' : 'Ivo Ivić', skill: 'productivity', status: 'employed',
  universityName: 'Univerzitet', workStateName: city.stateName, workStateId: city.stateId, homeStateId: city.stateId, homeStateName: city.stateName,
  cityId: city.id, cityName: city.name, factoryName: city.stateId === 1 ? 'Moj pogon' : 'Strani pogon', factoryId: city.id + 500,
  factoryLevel: 2, level: 2, remainingTurns: 25, progressPercent: 20, xpIntoLevel: 10, xpForNextLevel: 50, career: []
}));
const root = '/simulations/7';
const emptyCity = (city, simulation) => ({ city, simulation, costs: {}, universityCosts: { canBuild: false }, nationalities: { entries: [] }, universities: universities.filter((u) => u.cityId === city.id).map((u) => ({
  ...u, startLevelRange: { min: 1, max: 2 }, nextLevelPreview: { level: 3, expectedGraduates: 2.5, upkeep: 20, startLevelRange: { min: 1, max: 3 } },
  skillWeights: {}, recentGraduates: []
})) });

async function open(t, path, { mode = 'multiplayer', player = 1, Shell = null, cityRecord = emptyCity } = {}) {
  const fetch = globalThis.fetch;
  const simulation = { id: 7, mode, name: 'Partija', hasMap: true, states, players, armies: [], turnNumber: 6 };
  localStorage.setItem('armiskop.multiplayer.seat.7', String(player));
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    if (address.includes('/embassies')) return new Response(JSON.stringify({ message: 'Nema ambasade.' }), { status: 404 });
    const city = cities.find((candidate) => address === `${root}/cities/${candidate.id}`);
    const engineer = engineers.find((candidate) => address === `${root}/engineers/${candidate.id}`);
    const data = address === root ? simulation
      : address === `${root}/economy` ? { simulation, cities, states, world: { population: 9000 } }
        : address === `${root}/universities` ? { universities, states, turnNumber: 6, summary: {} }
          : address === `${root}/engineers` ? { engineers, states, skills: [], perks: [], turnNumber: 6, summary: { bySkill: {} }, flows: {} }
            : engineer ? { engineer } : city ? cityRecord(city, simulation)
              : address.endsWith('/status') ? { players, proposals: [] }
                : address.endsWith('/finances') ? { state: { ...states[0], budget: 2080 }, simulation, incomeForecast: { total: 200 }, obligations: { total: 20 } }
                  : address.endsWith('/diplomacy') ? { relations: [], treaties: [], states }
                    : address.endsWith('/diplomacy/states/1') ? { state: states[0], states, turnNumber: 6, relations: [{ stateId: 2, name: states[1].name, value: 20 }] }
                      : address.includes('/compare/') ? { turnNumber: 6, own: { ...states[0], agreements: [] }, other: { ...states[1], agreements: [], closedTurn: null }, relationHistory: [{ turnNumber: 6, value: 20 }] } : {};
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null, ...[
    ['states', States], ['states/:stateId', State], ['cities', Cities], ['cities/:cityId', City], ['universities', Universities], ['engineers', Engineers]
  ].map(([suffix, Page]) => h(Route, { key: suffix, path: `/simulations/:simulationId/${suffix}`, element: h(Page) })));
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, Shell ? h(Shell, { simulationId: 7 }, routes) : routes), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.fetch = fetch;
  });
  return view;
}

test('države skrivaju tuđi egzil, a javni pregled vraća isti označeni red', async (t) => {
  const view = await open(t, `${root}/states?order=name:asc`);
  const { container } = view;
  assertSameNode(container.querySelector('[data-world-entry="3"]'), null);
  assert.ok(container.querySelector('[data-world-entry="4"]'));
  assert.ok(container.querySelector('.ks-world-directory').matches('.is-states'));
  await click(container.querySelector('[data-world-entry="2"]'));
  const preview = container.querySelector('.ks-world-directory-preview');
  assert.match(preview.textContent, /Kraljevina.*Diplomatski pregled/);
  assert.doesNotMatch(preview.textContent, /9\.040 EUR/);
  await click(findButton(preview, 'Otvori pregled'));
  assert.ok(findButton(container, 'Ponudi trgovinu'), 'radnja prema odnosu iz ugla moje države (REQ-SW-1391)');
  assert.match(container.querySelector('.ks-versus').textContent, /Prihod po potezunije poznatonije poznato/);
  const returnTo = `${root}/states?order=name%3Aasc&entry=2`;
  const back = findButton(container, 'Nazad na države');
  assert.equal(back.getAttribute('href'), returnTo);
  await click(back);
  const row = container.querySelector('[data-world-entry="2"]');
  assert.equal(row.getAttribute('aria-current'), 'true');
  assertSameNode(document.activeElement, row, 'povratak iz diplomatskog pregleda');
});

test('postojeći prikaz registra otvara javni dosije i čuva adresu spiska', async (t) => {
  const module = 'worldDirectories';
  const previous = getModuleView(module);
  setModuleView(module, 'postojeci');
  try {
    const { container, location } = await open(t, `${root}/states?q=Kraljevina&order=name:asc`);
    await click(findButton(container, 'Kraljevina'));
    assert.equal(findButton(container, 'Nazad na države').getAttribute('href'), location.pathname + location.search);
  } finally {
    await React.act(() => setModuleView(module, previous));
  }
});

test('veliki registar gradova čuva filter, sortiranje i tačan red pri povratku', async (t) => {
  const view = await open(t, `${root}/cities?mine=1&desk=world&order=population:desc`);
  const { container } = view;
  assert.equal(container.querySelectorAll('[data-world-entry]').length, 92);
  await click(container.querySelector('[data-world-entry="201"]'));
  await click(findButton(container.querySelector('.ks-world-directory-preview'), 'Otvori grad'));
  assert.equal(view.location.pathname, `${root}/cities/201`);
  const back = findButton(container, 'Gradovi');
  const query = new URL(back.getAttribute('href'), 'https://armiskop.test').searchParams;
  assert.deepEqual(Object.fromEntries(query), { mine: '1', desk: 'world', order: 'population:desc', entry: '201' });
  await click(back);
  const row = container.querySelector('[data-world-entry="201"]');
  assert.equal(row.getAttribute('aria-current'), 'true');
  assertSameNode(document.activeElement, row, 'povratak iz dosijea grada');
});

test('grad iz mape zadržava kameru i otvara tačan stari URL', async (t) => {
  const from = `${root}/map?selection=city-11&camera=2%2C3%2C1.4`;
  const { container } = await open(t, `${root}/cities/11?tab=overview&from=${encodeURIComponent(from)}`);
  assert.match(container.querySelector('.city-page').textContent, /Grad slobode/);
  assert.equal(findButton(container, 'Mapa').getAttribute('href'), from);
});

test('pregled grada otvara radni panel s fokusom i čuva kontekst povratka na mapu', async (t) => {
  const from = `${root}/map?selection=city-11&camera=2%2C3%2C1.4`;
  const view = await open(t, `${root}/cities/11?from=${encodeURIComponent(from)}`);
  const { container } = view;
  assert.ok(container.querySelector('.ks-city-head'));
  assert.ok(container.querySelector('.ks-city-metrics'));
  await click(findButton(container, 'Otvori gradnju fabrike'));
  assert.equal(new URLSearchParams(view.location.search).get('tab'), 'factories');
  assert.equal(new URLSearchParams(view.location.search).get('from'), from);
  const panel = container.querySelector('.ks-city-tab-panel');
  assertSameNode(document.activeElement, panel);
  assert.ok(panel.querySelector('.asset-detail-slot'));
  assert.match(panel.textContent, /Nova fabrika/);
});

test('brza odluka iz pregleda bira ugroženu fabriku i otvara njene komande', async (t) => {
  const factory = { id: 9, name: 'Čeličana', level: 3, capacity: 200, workers: 160, profit: 650, plannedProfit: 800,
    progressPercent: 10, xpIntoLevel: 8, xpDecay: 10, xpToNextLevel: 50, nextLevelCost: 1200, dropsNextTurn: true };
  const other = { ...factory, id: 8, name: 'Drvna industrija', xpIntoLevel: 40, dropsNextTurn: false };
  const view = await open(t, `${root}/cities/11`, {
    cityRecord: (city, simulation) => ({
      ...emptyCity({ ...city, factories: [other, factory], factoryCount: 2 }, simulation),
      costs: { factoryBuildCost: 2000, maxFactoryXpPerAction: 1000 },
      stateBudget: 5000
    })
  });
  await click(findButton(view.container, 'Otvori fabriku'));
  assert.equal(new URLSearchParams(view.location.search).get('factory'), '9');
  const detail = view.container.querySelector('.asset-detail-slot');
  assert.match(detail.textContent, /Čeličana/);
  assert.match(detail.textContent, /Za nivo 4|Nivo 4/);
  const search = view.container.querySelector('input[type="search"]');
  await React.act(async () => {
    search.value = 'celicana';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const table = view.container.querySelector('.asset-master table');
  assert.match(table.textContent, /Čeličana/);
  assert.doesNotMatch(table.textContent, /Drvna industrija/);
  assert.match(detail.textContent, /Za nivo 4|Nivo 4/);
});

test('univerzitet u gradu članice otvara isti univerzitet uz plaćanje konfederacije', async (t) => {
  const view = await open(t, `${root}/universities?q=članice&sort=name&entry=116`);
  const { container } = view;
  const link = findButton(container.querySelector('.ks-world-directory-preview'), 'Otvori univerzitet');
  const target = new URL(link.getAttribute('href'), 'https://armiskop.test');
  assert.equal(target.pathname, `${root}/cities/16`);
  assert.equal(target.searchParams.get('university'), '116');
  assert.equal(target.searchParams.get('payer'), 'confederation');
  assert.equal(resolvePlayDeskLocation(target.pathname, target.search, { activeStateId: 1 }).destinationKey, 'universities');
  await click(link);
  assert.equal(findButton(container, 'Nazad na univerzitete').getAttribute('href'),
    `${root}/universities?q=%C4%8Dlanice&sort=name&entry=116`);
});

test('posmatrač vidi javni zapis i podatke inženjera bez putanje do tuđe fabrike', async (t) => {
  await t.test('grad', async (t) => {
    const { container } = await open(t, `${root}/cities?entry=12`, { player: 3 });
    const preview = container.querySelector('.ks-world-directory-preview');
    assert.match(preview.textContent, /Strani grad.*Samo pregled/);
    assertSameNode(findButton(preview, 'Otvori grad'), null);
  });
  await t.test('inženjer', async (t) => {
    const { container } = await open(t, `${root}/engineers?engineer=312`, { player: 3 });
    const preview = container.querySelector('.engineer-detail-panel');
    assert.match(preview.textContent, /Ivo Ivić.*Strani pogon/);
    assertSameNode(findButton(preview, 'Strani pogon'), null);
  });
});

test('prazan rezultat se može očistiti bez gubitka sortiranja', async (t) => {
  const view = await open(t, `${root}/universities?q=nepostoji&sort=name&dir=desc`);
  const { container } = view;
  assert.match(container.textContent, /Nema pogodaka/);
  await click(findButton(container, 'Poništi filtere'));
  const params = new URLSearchParams(view.location.search);
  assert.deepEqual(Object.fromEntries(params), { sort: 'name', dir: 'desc' });
  assert.ok(container.querySelector('[data-world-entry="111"]'));
});
