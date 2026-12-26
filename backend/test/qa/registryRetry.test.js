import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { requireFrontend } from '../helpers/frontendRenderHarness.js';
import { createRequestLog, runHooks, settle } from '../helpers/hookTestRunner.js';

// REQ-SW-1205 (Issue #578): ponovni pokušaj na registrima i dosijeima, vrste greške i jedan zahtjev u letu.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const useRetryableRecord = load('hooks/useRetryableRecord.js').default;
const { describeLoadFailure } = load('utils/loadFailureUi.js');
const { Route, Routes } = requireFrontend('react-router-dom');

const CONNECTION = 'Nema veze sa računarom koji je pokrenuo igru.';
const simulation = { id: 4, name: 'Proba', mode: 'gm', hasMap: true, states: [{ id: 2, name: 'Grčka' }], armies: [], players: [] };
const world = { population: 10, unemploymentPercent: 1 };
const SCREENS = [
  { name: 'Gradovi', page: 'pages/SimulationCitiesPage.jsx', route: 'cities', path: 'cities?q=Niš&state=2', title: 'Gradovi nisu učitani',
    data: { '/economy': { simulation, world, states: simulation.states, cities: [] } }, loaded: '0 gradova' },
  { name: 'Fabrike', page: 'pages/SimulationFactoriesPage.jsx', route: 'factories', path: 'factories?q=Niš&state=2', title: 'Fabrike nisu učitane',
    data: { '/factories': { states: simulation.states, factories: [], summary: { factoryCount: 0, levelTotal: 0, workers: 0, capacity: 0, profit: 0, xpDecay: 0, decliningCount: 0 } } }, loaded: '0 fabrika' },
  { name: 'Države', page: 'pages/SimulationStatesPage.jsx', route: 'states', path: 'states?q=Gr', title: 'Države nisu učitane',
    data: { '/simulations/4': simulation }, loaded: 'Grčka' },
  { name: 'Dosije grada', page: 'pages/SimulationCityPage.jsx', route: 'cities/:cityId', path: 'cities/9?tab=factories', title: 'Grad nije učitan',
    // Prazan dosije je dovoljan: provjerava se da uspjeh sklanja grešku.
    data: { '/cities/9': null }, loaded: 'Učitavanje grada' },
  { name: 'Diplomatski dosije', page: 'components/state/DiplomaticStateView.jsx', route: 'states/:stateId', path: 'states/2?from=%2Fsimulations%2F4%2Fstates%3Fq%3DGr', title: 'Država nije učitana',
    data: { '/simulations/4': simulation, '/diplomacy?view=public': { states: [], relations: [], treaties: [] }, '/diplomacy/states/2': { nationalities: null } }, loaded: 'Diplomatski pregled' }
];

// Server koji se uključuje i isključuje; odgovori na ponovljene zahtjeve čekaju dok test ne pozove release().
function fakeServer(data) {
  const server = { mode: 'offline', counts: {}, waiting: [], status: 404 };
  const answer = (key) => new Response(JSON.stringify({ data: data[key] }), { status: 200 });
  globalThis.fetch = (url) => {
    const key = Object.keys(data).filter((suffix) => String(url).endsWith(suffix)).sort((a, b) => b.length - a.length)[0];
    if (!key) return new Promise(() => {});
    server.counts[key] = (server.counts[key] ?? 0) + 1;
    if (server.mode === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    if (server.mode === 'refuse') return Promise.resolve(new Response(JSON.stringify({ message: 'Server odbija.' }), { status: server.status }));
    return new Promise((resolve) => { server.waiting.push(() => resolve(answer(key))); });
  };
  server.release = () => React.act(async () => {
    server.waiting.splice(0).forEach((resolve) => resolve());
    await settle();
  });
  return server;
}

async function open(t, screen, mode) {
  const server = fakeServer(screen.data);
  Object.assign(server, mode);
  const element = React.createElement(load(screen.page).default);
  const view = await mount(React.createElement(Routes, null, React.createElement(Route, { path: `/simulations/:simulationId/${screen.route}`, element })),
    { path: `/simulations/4/${screen.path}` });
  t.after(view.unmount);
  return { server, view, text: () => view.container.textContent };
}

for (const screen of SCREENS) {
  test(`${screen.name}: prekid veze nudi ponovni pokušaj, dvoklik šalje jedan zahtjev, uspjeh briše grešku`, async (t) => {
    const { server, view, text } = await open(t, screen, {});
    assert.ok(text().includes(screen.title) && text().includes(CONNECTION), text());
    const address = view.location.pathname + view.location.search;

    server.mode = 'online';
    const retry = findButton(view.container, 'Pokušaj ponovo');
    await React.act(async () => {
      retry.focus();
      for (let i = 0; i < 2; i += 1) retry.dispatchEvent(Object.assign(new Event('click', { bubbles: true, cancelable: true }), { button: 0 }));
    });
    const busy = findButton(view.container, 'Pokušaj ponovo');
    assertSameNode(document.activeElement, busy, 'fokus ostaje na dugmetu');
    assert.equal(busy.getAttribute('aria-busy'), 'true');
    await click(busy);
    for (const [key, count] of Object.entries(server.counts)) assert.equal(count, 2, `${key}: prvi pokušaj i jedan ponovni`);

    await server.release();
    assert.ok(!text().includes(screen.title) && text().includes(screen.loaded), text());
    assert.equal(view.location.pathname + view.location.search, address, 'filteri i izbor ostaju u adresi');
  });

  test(`${screen.name}: zabranjen zapis nema ponovni pokušaj, samo povratak`, async (t) => {
    const { view, text } = await open(t, screen, { mode: 'refuse', status: 403 });
    assert.equal(findButton(view.container, 'Pokušaj ponovo') === null, true);
    assert.ok(findButton(view.container, 'Nazad na') !== null, text());
  });
}

test('vrsta greške: zabranjeno, nepostojeće i prolazno', () => {
  const texts = { missing: { title: 'Grad nije nađen', message: 'Ovaj grad više nije u partiji.' } };
  const failure = (changes, message = 'Razlog.') => describeLoadFailure(Object.assign(new Error(message), changes), texts);
  assert.deepEqual(failure({ status: 404 }), { kind: 'missing', title: 'Grad nije nađen', message: 'Ovaj grad više nije u partiji.', canRetry: false });
  assert.deepEqual([failure({ status: 403 }).kind, failure({ status: 403 }).canRetry, failure({ status: 403 }).message], ['denied', false, 'Razlog.']);
  assert.deepEqual([failure({ status: 409, code: 'state_unified' }).kind, failure({ status: 409, code: 'state_unified' }).message], ['missing', 'Razlog.']);
  assert.equal(failure({ status: 400 }, 'Simulacija nije pronađena.').kind, 'missing');
  for (const status of [500, 503, 400]) assert.deepEqual([failure({ status }).kind, failure({ status }).canRetry], ['failed', true]);
  assert.equal(describeLoadFailure(new TypeError('Failed to fetch')).message, CONNECTION);
});

test('useRetryableRecord: zakašnjeli odgovor ranijeg ključa se odbacuje, greška ne prelazi na novi ključ', async (t) => {
  const log = createRequestLog();
  const view = (key) => () => useRetryableRecord(() => log.request(key), key);
  const hook = runHooks(view('a'));
  t.after(() => hook.unmount());
  hook.render(view('b'));
  log.calls[1].reject(new Error('Pad'));
  await settle();
  assert.equal(hook.result.error.message, 'Pad');
  log.calls[0].resolve({ key: 'a' });
  await settle();
  assert.equal(hook.result.record, null, 'zapis ključa a ne smije ući u b');
  hook.result.reload();
  hook.result.reload();
  assert.equal(log.calls.length, 3);
  assert.deepEqual([hook.result.error.message, hook.result.isLoading], ['Pad', true], 'greška ostaje dok traje novi pokušaj');
  hook.render(view('c'));
  assert.deepEqual([hook.result.error, hook.result.isLoading], [null, true]);
  log.calls[3].resolve({ key: 'c' });
  await settle();
  assert.deepEqual([hook.result.record, hook.result.isLoading], [{ key: 'c' }, false]);
});
