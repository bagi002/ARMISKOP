import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { createRequestLog, runHooks, settle } from '../helpers/hookTestRunner.js';

// REQ-SW-1188 (Issue #561): prekid veze prije prelaska iz čekaonice u partiju.
const module = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const MultiplayerLobby = module('components/multiplayer/MultiplayerLobby.jsx').default;
const useSeatActions = module('hooks/useSeatActions.js').default;
const PLAYERS = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
const lobbyOf = (...present) => ({
  total: 2, presentCount: present.filter(Boolean).length, isComplete: present.every(Boolean),
  seats: PLAYERS.map((player, index) => ({ ...player, present: present[index], isMe: index === 0 }))
});
const COMPLETE = lobbyOf(true, true);

function mockFetch(t) {
  const { calls, request } = createRequestLog();
  t.mock.method(globalThis, 'fetch', (url, options) => request(url, options));
  return calls;
}

function openLobby(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const calls = mockFetch(t);
  const onStart = t.mock.fn();
  const leaveSeat = t.mock.fn();
  const context = { simulationId: 7, simulationName: 'LAN veče', mode: 'multiplayer', player: PLAYERS[0], statesOfPlayer: () => [], leaveSeat };
  const lobby = runHooks(() => MultiplayerLobby({ onStart }), { context });
  t.after(() => lobby.unmount());
  return {
    calls, leaveSeat, lobby,
    starts: () => onStart.mock.callCount(),
    html: () => renderInRouter(lobby.result),
    wait: async (ms) => { t.mock.timers.tick(ms); await settle(); },
    answer: async (data) => { calls.at(-1).resolve(new Response(JSON.stringify({ data }))); await settle(); await settle(); },
    fail: async () => { calls.at(-1).reject(new TypeError('Failed to fetch')); await settle(); await settle(); }
  };
}

function findByText(element, text) {
  if (Array.isArray(element)) return element.map((child) => findByText(child, text)).find(Boolean);
  if (!element?.props) return undefined;
  return element.props.children === text ? element : findByText(element.props.children, text);
}

function assertStale(html) {
  assert.match(html, /Posljednje poznato: prisutni 2 od 2/);
  assert.match(html, /Posljednje poznato: na mreži/);
  assert.match(html, /Ulazak u partiju čeka novu uspješnu provjeru/);
  assert.match(html, /Nema veze sa računarom/);
  assert.match(html, /Pokušaj ponovo/);
  assert.doesNotMatch(html, /Partija počinje|is-complete|>Na mreži</);
}

test('svi prisutni: ulazak poslije pauze i potvrde novim očitavanjem', async (t) => {
  const view = openLobby(t);
  await view.answer(COMPLETE);
  assert.match(view.html(), /Partija počinje/);
  await view.wait(1500);
  assert.deepEqual([view.calls.length, view.starts()], [2, 0]);
  await view.answer(COMPLETE);
  assert.equal(view.starts(), 1);
});

test('prekid tokom odbrojavanja zaustavlja ulazak, a oporavak ga pokreće ispočetka', async (t) => {
  const view = openLobby(t);
  await view.answer(COMPLETE);
  await view.wait(1500);
  await view.fail();
  assertStale(view.html());
  await view.wait(1999);
  assert.deepEqual([view.calls.length, view.starts()], [2, 0]);
  await view.wait(1);
  await view.fail();
  await view.wait(1999);
  assertStale(view.html());
  assert.equal(view.starts(), 0);
  await view.wait(1);
  await view.answer(COMPLETE);
  const recovered = view.html();
  assert.match(recovered, /Partija počinje/);
  assert.doesNotMatch(recovered, /Posljednje poznato|Nema veze/);
  await view.wait(1499);
  assert.equal(view.starts(), 0);
  await view.wait(1);
  await view.answer(COMPLETE);
  assert.equal(view.starts(), 1);
});

test('igrač koji ode tokom odbrojavanja vraća čekanje', async (t) => {
  const view = openLobby(t);
  await view.answer(COMPLETE);
  await view.wait(1500);
  await view.answer(lobbyOf(true, false));
  assert.match(view.html(), /Čekamo: Marko\./);
  await view.wait(1999);
  assert.equal(view.starts(), 0);
});

test('neuspjelo prvo očitavanje ne tvrdi da provjera traje', async (t) => {
  const view = openLobby(t);
  assert.match(view.html(), /Provjeravamo ko je prisutan/);
  await view.fail();
  assert.match(view.html(), /Prisustvo još nije poznato/);
  assert.match(view.html(), /Čekaonica nije učitana/);
  assert.doesNotMatch(view.html(), /Provjeravamo/);
});

test('izlazak iz čekaonice otkazuje ulazak i najavu početka, i dok potvrda traje', async (t) => {
  const view = openLobby(t);
  await view.answer(COMPLETE);
  await view.wait(1500);
  findByText(view.lobby.result, 'Promijeni igrača').props.onClick();
  assert.equal(view.leaveSeat.mock.callCount(), 1);
  assert.match(view.html(), /Napuštaš čekaonicu/);
  assert.doesNotMatch(view.html(), /Partija počinje/);
  await view.answer(COMPLETE);
  await view.wait(1500);
  assert.equal(view.starts(), 0);
});

test('napuštanje mjesta ne čeka zauvijek vezu koja ne odgovara', async (t) => {
  const deadline = new AbortController();
  t.mock.method(AbortSignal, 'timeout', () => deadline.signal);
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const removed = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => null, setItem() {}, removeItem: (key) => removed.push(key) }
  });
  t.after(() => (saved ? Object.defineProperty(globalThis, 'localStorage', saved) : delete globalThis.localStorage));
  t.mock.method(globalThis, 'fetch', (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  const actions = runHooks(() => useSeatActions(7, { player: PLAYERS[0], seatState: 'mine' }));
  const left = actions.result.leaveSeat();
  await settle();
  assert.equal(removed.length, 0);
  deadline.abort();
  await left;
  assert.equal(removed.length, 1);
});
