import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { buildPlayDestinations, resolvePlayDeskLocation } from '../../../frontend/src/utils/playDeskNav.js';

// Registar fabrika na Komandnom stolu (REQ-SW-1388, #877).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Factories = load('pages/SimulationFactoriesPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { getModuleView, setModuleView } = load('utils/uiModules.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;
const root = '/simulations/7';
const states = [{ id: 1, name: 'Republika', playerId: 1 }, { id: 2, name: 'Kraljevina', playerId: 2 }];
const players = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Ivo' }, { id: 3, name: 'Bez države' }];
const factory = (id, name, state, extra) => ({ id, name, cityId: 10 + state.id, cityName: `Grad ${state.name}`, cityIsCapital: true, stateId: state.id, stateName: state.name,
  level: 2, xp: 100 * id, xpIntoLevel: 20, xpForNextLevel: 200, xpToNextLevel: 180, progressPercent: 10, xpDecay: 3, dropsNextTurn: false,
  workers: 500, capacity: 1000, staffingPercent: 50, profit: 700, plannedProfit: 1400, ...extra });
const factories = [factory(1, 'Željezara', states[0], { dropsNextTurn: true }), factory(2, 'Mlin', states[0]), factory(3, 'Rudnik', states[1])];

async function open(t, query = '', { mode = 'multiplayer', player = 1, rows = factories } = {}) {
  const fetch = globalThis.fetch;
  localStorage.setItem('armiskop.multiplayer.seat.7', String(player));
  const simulation = { id: 7, mode, name: 'Partija', states, players, armies: [], turnNumber: 6 };
  globalThis.fetch = async (url) => {
    const address = new URL(url).pathname.slice(4);
    const data = address === root ? simulation
      : address === `${root}/factories` ? { states, factories: rows, summary: { factoryCount: 3, levelTotal: 6, workers: 1500, capacity: 3000, profit: 2100, xpDecay: 9, decliningCount: 1 } }
        : address.endsWith('/status') ? { players, proposals: [] } : {};
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/factories', element: h(Factories) }), h(Route, { path: '*', element: h('p', null, 'drugi ekran') }))),
  { path: `${root}/factories${query}` });
  t.after(async () => { await view.unmount(); localStorage.removeItem('armiskop.multiplayer.seat.7'); globalThis.fetch = fetch; });
  const ids = () => view.container.querySelectorAll('[data-world-entry]').map((row) => row.getAttribute('data-world-entry'));
  return { ...view, ids, params: () => Object.fromEntries(new URLSearchParams(view.location.search)), preview: () => view.container.querySelector('.ks-world-directory-preview') };
}

test('igrač počinje od svojih fabrika, a zbir i pristup prate opseg', async (t) => {
  const { container, ids, params, preview } = await open(t);
  assert.deepEqual(ids(), ['2', '1']);
  assert.match(container.querySelector('.ks-bar').textContent, /Moje fabrike.*Nivoa4.*Radnici1\.000 od 2\.000.*Pada nivo1/);
  assert.match(preview().textContent, /Mlin.*Dosije dostupan.*Pri punoj popunjenosti1\.400 EUR/);
  await click(findButton(container, 'Sve'));
  assert.deepEqual(ids(), ['3', '2', '1']);
  assert.equal(params().scope, 'all');
  assert.doesNotMatch(container.querySelector('.ks-world-directory-list').textContent, /Samo pregled/, 'oznaka se ne ponavlja u redovima');
  assert.match(preview().textContent, /Rudnik.*Samo pregled/);
  assertSameNode(findButton(preview(), 'Otvori fabriku'), null);
});

test('izbor stoji u adresi, a fabrika i država vraćaju na isti red', async (t) => {
  const view = await open(t);
  await click(view.container.querySelector('[data-world-entry="1"]'));
  assert.deepEqual(view.params(), { entry: '1', scope: 'mine' });
  assert.match(view.preview().textContent, /Pada nivo/);
  const href = findButton(view.preview(), 'Otvori fabriku').getAttribute('href');
  const target = new URL(href, 'https://armiskop.test');
  assert.equal(target.pathname, `${root}/cities/11`);
  assert.equal(target.searchParams.get('factory'), '1');
  assert.equal(target.searchParams.get('from'), `${root}/factories?entry=1&scope=mine`);
  const origin = resolvePlayDeskLocation(target.pathname, target.search, { ownsState: () => true, activeStateId: 1 });
  assert.deepEqual(origin, { entry: 'world', destinationKey: 'factories' });
});

test('stara adresa sa državom ili pretragom prikazuje sve fabrike, a GM nema opseg', async (t) => {
  const byState = await open(t, '?state=2');
  assert.deepEqual(byState.ids(), ['3']);
  const search = await open(t, '?q=mlin');
  assert.deepEqual(search.ids(), ['2']);
  const gm = await open(t, '', { mode: 'gm' });
  assert.equal(gm.ids().length, 3);
  assertSameNode(findButton(gm.container, 'Moje'), null);
});

test('prazan opseg i prazan filter nude izlaz', async (t) => {
  const none = await open(t, '', { player: 2, rows: factories.slice(0, 2) });
  assert.match(none.container.textContent, /Tvoje države još nemaju fabriku/);
  await click(findButton(none.container, 'Prikaži sve'));
  assert.equal(none.ids().length, 2);
  const filtered = await open(t, '?scope=mine&q=xyz');
  await click(findButton(filtered.container, 'Poništi filtere'));
  assert.deepEqual(filtered.ids(), ['2', '1']);
});

test('Fabrike imaju svoju stavku u Svijetu, a postojeći prikaz ostaje dostupan', async (t) => {
  const item = buildPlayDestinations(7, 1).world.find(({ key }) => key === 'factories');
  assert.deepEqual([item.label, item.to], ['Fabrike', `${root}/factories`]);
  assert.deepEqual(resolvePlayDeskLocation(`${root}/factories`), { entry: 'world', destinationKey: 'factories' });
  const previous = getModuleView('worldDirectories');
  setModuleView('worldDirectories', 'postojeci');
  try {
    const { container } = await open(t);
    assert.match(container.textContent, /Sve fabrike svih država.*Željezara/);
  } finally {
    await React.act(() => setModuleView('worldDirectories', previous));
  }
});
