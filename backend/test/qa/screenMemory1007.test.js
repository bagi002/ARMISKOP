import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1420 (#1007): posljednji podaci ekrana, zadržavanje prethodnog ekrana i odložena poruka učitavanja.
const { act } = React.act ? React : requireFrontend('react-dom/test-utils');
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(src(path));
const memory = load('utils/screenMemory.js');
const { createScreenHold } = load('utils/screenHold.js');
const { markNavigation, remainingLoadingDelay, LOADING_DELAY_MS } = load('utils/loadingDelay.js');
const SEAT_KEY = 'armiskop.multiplayer.seat.7';

function useStorage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key)
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
    memory.clearScreenMemory();
  });
  return globalThis.localStorage;
}

function source(responses, simulationId = 7) {
  const calls = [];
  return { key: `/simulations/${simulationId}/proba`, simulationId, calls, load: async () => { calls.push(1); return responses(); } };
}

test('zapis se pamti po sjedištu i briše poslije radnje, poteza i promjene sjedišta', async (t) => {
  const storage = useStorage(t);
  const record = source(() => ({ kasa: 10 }));
  storage.setItem(SEAT_KEY, '1');
  await memory.loadScreenRecord(record);
  assert.deepEqual(memory.readScreenRecord(record), { kasa: 10 });
  storage.setItem(SEAT_KEY, '2');
  assert.equal(memory.readScreenRecord(record), null, 'drugi igrač ne vidi tuđi zapis');
  storage.setItem(SEAT_KEY, '1');
  memory.clearScreenMemory(70);
  assert.ok(memory.readScreenRecord(record), 'druga partija ne briše ovaj zapis');
  memory.clearScreenMemory(7);
  assert.equal(memory.readScreenRecord(record), null);
});

test('odgovor na zahtjev poslat prije radnje se prikaže, ali se ne pamti', async (t) => {
  useStorage(t);
  let answer;
  const slow = source(() => new Promise((resolve) => { answer = resolve; }));
  const pending = memory.loadScreenRecord(slow);
  await Promise.resolve();
  memory.clearScreenMemory(7);
  answer({ kasa: 1 });
  const stale = await pending;
  assert.deepEqual(stale, { kasa: 1 });
  memory.writeScreenRecord(slow, stale);
  assert.equal(memory.readScreenRecord(slow), null);
});

test('prvi prikaz koristi upravo stigao podatak, osvježavanje ide na server, a isti odgovor zadržava objekat', async (t) => {
  useStorage(t);
  const record = source(() => ({ kasa: 10 }));
  const first = await memory.loadScreenRecord(record);
  assert.equal(await memory.loadScreenRecord(record, { recent: true }), first);
  assert.equal(record.calls.length, 1);
  assert.equal(await memory.loadScreenRecord(record), first, 'nepromijenjen odgovor ne crta ekran ponovo');
  assert.equal(record.calls.length, 2);
  await memory.loadScreenRecord(record, { recent: true, now: () => Date.now() + memory.RECENT_MS + 1 });
  assert.equal(record.calls.length, 3);
});

test('povratak na ekran odmah crta posljednje podatke, a novi ih zamijene u pozadini', async (t) => {
  useStorage(t);
  const useScreenRecord = load('hooks/useScreenRecord.js').default;
  let next = 1;
  const waiting = [];
  const screen = { key: '/simulations/7/kasa', simulationId: 7, load: () => new Promise((resolve) => { waiting.push(() => resolve({ kasa: next })); }) };
  function Screen() {
    const { record, setRecord, loadRecord } = useScreenRecord(screen);
    React.useEffect(() => { loadRecord().then(setRecord); }, [loadRecord, setRecord]);
    return React.createElement('p', null, record ? `kasa ${record.kasa}` : 'prazno');
  }
  const first = await mount(React.createElement(Screen));
  assert.equal(first.container.textContent, 'prazno');
  await act(async () => { waiting.shift()(); });
  assert.equal(first.container.textContent, 'kasa 1');
  await first.unmount();
  const realNow = Date.now;
  Date.now = () => realNow() + 60_000;
  t.after(() => { Date.now = realNow; });
  next = 2;
  const second = await mount(React.createElement(Screen), { keepMemory: true });
  t.after(() => second.unmount());
  assert.equal(second.container.textContent, 'kasa 1');
  await act(async () => { waiting.shift()(); });
  assert.equal(second.container.textContent, 'kasa 2');
});

test('prethodni ekran čeka podatke, najviše koliko i poruka učitavanja', async () => {
  let ready = false;
  let finishPreload;
  let timeout;
  const delays = [];
  const hold = createScreenHold({
    isReady: () => ready, preload: () => new Promise((resolve) => { finishPreload = resolve; }), mark: () => {},
    setTimer: (run, delay) => { timeout = run; delays.push(delay); }
  });
  const wait = hold.begin('/drzava', {});
  assert.equal(hold.begin('/drzava', {}), wait, 'ponovljeno crtanje čeka isto obećanje');
  assert.deepEqual(delays, [LOADING_DELAY_MS]);
  finishPreload();
  await wait;
  assert.equal(hold.begin('/drzava', {}), null);
  hold.finish();
  const slow = hold.begin('/mapa', {});
  timeout();
  await slow;
  assert.equal(hold.begin('/mapa', {}), null, 'spor server ne drži igrača na starom ekranu');
  hold.finish();
  ready = true;
  assert.equal(hold.begin('/vojske', {}), null, 'poznat ekran se otvara odmah');
});

test('poruka se vidi 400 ms od otvaranja ekrana, a njeno mjesto postoji odmah', async (t) => {
  assert.equal(remainingLoadingDelay(1000), LOADING_DELAY_MS);
  markNavigation(1000);
  assert.equal(remainingLoadingDelay(1150), 250);
  assert.equal(remainingLoadingDelay(1400), 0);
  assert.equal(remainingLoadingDelay(9000), LOADING_DELAY_MS);
  const { default: LoadingState } = load('components/ui/LoadingState.jsx');
  const view = await mount(React.createElement(LoadingState, { message: 'Učitavanje države…' }));
  t.after(() => view.unmount());
  const node = view.container.querySelector('[role="status"]');
  assert.match(node.getAttribute('class'), /ui-loading-late/);
  assert.match(readFileSync(src('styles/ui-kit-states.css'), 'utf8'), /\.ui-loading-late \{ animation: ui-loading-reveal [^}]*var\(--ui-loading-delay, 400ms\) backwards !important/);
});

test('svaka stavka menija zna svoj kod i podatke; tuđa država čita javni prikaz', () => {
  const { resolveScreen } = load('utils/screenPreload.js');
  const names = (path, search, access) => resolveScreen(path, search, access)?.sources.map(({ key }) => key.replace('/simulations/7/', ''));
  const suffixes = ['', '/map', '/states', '/armies', '/market', '/cities', '/factories', '/universities', '/engineers', '/companies', '/statistics', '/chronicle', '/diplomacy', '/un', '/wars'];
  for (const suffix of suffixes) assert.ok(resolveScreen(`/simulations/7${suffix}`)?.sources.length, suffix || 'Središte');
  const own = { usesSeats: true, ownsState: (id) => id === 3 };
  assert.deepEqual(names('/simulations/7/states/3', '?tab=defense', own), ['drzava/3', 'kasa/3', 'vlada/3', 'smjernice/3/defense']);
  assert.deepEqual(names('/simulations/7/states/4', '', own), ['tudja-drzava/4']);
  assert.deepEqual(names('/simulations/7/wars/2/battles/5', ''), ['bitka/2/5']);
  assert.equal(resolveScreen('/simulations/7/nepoznato'), null);
  assert.equal(resolveScreen('/maps'), null);
});

test('ScreenGate: stari ekran ostaje dok novi ne dobije podatke, bez poruke učitavanja', async (t) => {
  const original = globalThis.fetch;
  let release;
  globalThis.fetch = () => new Promise((resolve) => {
    release = () => resolve(new Response(JSON.stringify({ data: { wars: [] } }), { status: 200 }));
  });
  t.after(() => { globalThis.fetch = original; });
  const { default: ScreenGate } = load('components/shell/ScreenGate.jsx');
  const { Route, Routes, useNavigate } = requireFrontend('react-router-dom');
  let navigate;
  const Old = () => { navigate = useNavigate(); return React.createElement('p', null, 'stari ekran'); };
  const h = React.createElement;
  const view = await mount(h(React.Suspense, { fallback: h('p', null, 'poruka') }, h(ScreenGate, null, h(Routes, null,
    h(Route, { path: '/simulations/:id/chronicle', element: h(Old) }),
    h(Route, { path: '/simulations/:id/wars', element: h('p', null, 'novi ekran') })))), { path: '/simulations/7/chronicle' });
  t.after(() => view.unmount());
  // Ruter igre mijenja adresu kroz startTransition (main.jsx), a testni ruter ne.
  await act(async () => { React.startTransition(() => navigate('/simulations/7/wars')); });
  assert.equal(view.container.textContent, 'stari ekran');
  await act(async () => { release(); await new Promise((resolve) => { setTimeout(resolve, 20); }); });
  assert.equal(view.container.textContent, 'novi ekran');
});
