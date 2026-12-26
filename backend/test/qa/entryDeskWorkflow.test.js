import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const Home = load('pages/HomePage.jsx').default;
const Wizard = load('pages/CreateSimulationPage.jsx').default;
const Gate = load('components/multiplayer/SimulationMultiplayerGate.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { Link, Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;
document.documentElement.dataset = {};
globalThis.dispatchEvent = (event) => document.documentElement.dispatchEvent(event);
const host = { id: 1, name: 'Ana', stateCount: 1, color: '#6fd6b0' };
const guest = { id: 2, name: 'Marko', stateCount: 1, color: '#81aae1' };
const players = [host, guest];
const states = [{ id: 11, name: 'Republika Alfa', playerId: 1 }, { id: 12, name: 'Republika Beta', playerId: 2 }];
const entry = (id, mode, name) => ({
  id, mode, name, mapName: 'Balkanika', stateCount: 2, turnNumber: 7,
  currentMonth: 1, startYear: 1950, players: mode === 'single_player' ? [host] : players
});
// Spisak partija nosi države igrača (REQ-SW-1460).
const sp = { ...entry(641, 'single_player', 'Samostalna partija'), players: [{ id: 1, name: 'Ana', states: [{ id: 1, name: 'Republika Alfa', treasury: 5000 }] }] };
const mp = entry(642, 'multiplayer', 'Veče na mreži');
const gm = entry(643, 'gm', 'Sačuvana GM kampanja');
const map = { id: 'balkan-1950', name: 'Balkanika', source: 'builtin', description: 'Početna karta Balkana', stateCount: 2 };
const template = { ...map, suggestedStartYear: 1950, seed: 'entry-desk-test',
  scenario: { nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: { 'Republika Alfa': 'n', 'Republika Beta': 'n' } },
  states: [{ name: 'Republika Alfa', territoryKm2: 7000, color: '#874c41', cities: [{ name: 'Grad' }] }, { name: 'Republika Beta', territoryKm2: 9000, color: '#48806b', cities: [{ name: 'Selo' }] }]
};

const ownership = { ...mp, states, armies: [] };
const present = (activeIds) => ({
  total: players.length, presentCount: activeIds.length, isComplete: activeIds.length === players.length,
  seats: players.map((player) => ({ ...player, present: activeIds.includes(player.id) }))
});
const pause = (ms) => React.act(() => new Promise((resolve) => setTimeout(resolve, ms)));

function Entry({ id }) {
  return h(MultiplayerProvider, { simulationId: id }, h(Gate, null, h('main', { id: 'gs-content', tabIndex: -1 }, 'Otvorena partija', h(Link, { to: '/simulations' }, 'Nazad u Biblioteku'))));
}

async function open(t, path = '/', { simulations = [mp, sp, gm], last = null, seat = null, readOwnership, lobby = { result: present([1]) } } = {}) {
  const before = globalThis.fetch;
  let liveView;
  const claims = new Set();
  const writes = [];
  if (last) localStorage.setItem('armiskop:last-simulation-id', String(last));
  if (seat) localStorage.setItem('armiskop.multiplayer.seat.642', String(seat));
  globalThis.fetch = async (url, request = {}) => {
    const part = new URL(url).pathname.slice(4);
    if (part === '/simulations/643' && readOwnership) return readOwnership();
    if (part.endsWith('/lobby') && lobby.error) return new Response(JSON.stringify({ message: 'Prekinuta veza' }), { status: 503 });
    if (part.endsWith('/claim')) {
      const id = Number(part.split('/').at(-2));
      writes.push({ id, method: request.method });
      if (request.method === 'POST') claims.add(id);
      if (request.method === 'DELETE') claims.delete(id);
    }
    const data = part === '/lan-join' ? { hosts: ['192.168.1.45', '10.1.0.21'] }
      : part === '/simulations' ? simulations
      : part === '/simulations/642' ? ownership
        : part === '/simulations/643' ? { ...gm, states }
          : part === '/simulations/641' ? { ...sp, states }
            : part === '/maps' ? [map]
              : part === '/maps/balkan-1950' ? { ...map, template }
                : part.endsWith('/lobby') ? lobby.result
                  : part.endsWith('/seats') ? players.map((player) => ({ ...player, claim: { state: claims.has(player.id) ? 'mine' : 'free' } }))
                    : { proposals: [], seat: { state: 'mine' }, turnNumber: 7 };
    return new Response(JSON.stringify({ data }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/', element: h(Home) }),
    h(Route, { path: '/simulations', element: h(Home, { initialScreen: 'load' }) }),
    h(Route, { path: '/simulations/new', element: h(Wizard) }),
    ...simulations.map((simulation) => h(Route, { key: simulation.id, path: `/simulations/${simulation.id}/*`, element: h(Entry, { id: simulation.id }) })));
  t.after(async () => {
    await liveView?.unmount();
    globalThis.fetch = before;
    localStorage.removeItem('armiskop:last-simulation-id');
    for (const { id } of simulations) localStorage.removeItem(`armiskop.multiplayer.seat.${id}`);
  });
  liveView = await mount(routes, { path });
  return { view: liveView, writes };
}

test('početni meni koristi stvarnu kartu i prikazuje prvi ulaz, SP ili poznatog MP igrača', async (t) => {
  for (const [options, expected] of [
    [{ simulations: [] }, /Prva partija/],
    [{ last: sp.id }, /Vodiš državu Republika Alfa/],
    [{ last: mp.id, seat: guest.id }, /Nastavljaš kao Marko/]
  ]) {
    await t.test(expected.source, async (part) => {
      const { view } = await open(part, '/', options);
      assert.ok(view.container.querySelector('.ks-entry-map').querySelector('svg'));
      assert.match(view.container.querySelector('.mm-home-briefing').textContent, expected);
      assert.ok(findButton(view.container, 'Biblioteka partija'));
    });
  }
});

test('stara GM partija ostaje otvoriva iz Biblioteke i preko direktne adrese', async (t) => {
  const { view } = await open(t, '/', { simulations: [gm] });
  assert.match(view.container.querySelector('.mm-home-briefing').textContent, /GM partija/);
  await click(findButton(view.container, 'Biblioteka partija'));
  assert.match(view.container.querySelector('.mm-library-detail').textContent, /Game master · sve države/);
  assert.ok(view.container.querySelector('.ks-saved-game-body').querySelector('.mm-library-preview'));
  await click(findButton(view.container.querySelector('.ks-saved-game-head'), 'Uđi u partiju'));
  assert.equal(view.location.pathname, '/simulations/643');
  assert.match(view.container.textContent, /Otvorena partija/);
});

test('učitavanje partije, greška i ponovni pokušaj ostaju na Komandnom stolu', async (t) => {
  let answer;
  const first = new Promise((resolve) => { answer = resolve; });
  let reads = 0;
  const readOwnership = async () => reads++ === 0 ? first : new Response(JSON.stringify({ data: { ...gm, states } }));
  const { view } = await open(t, '/simulations/643', { readOwnership });
  const screen = view.container.querySelector('[data-ui-style="komanda"]');
  const loading = screen.querySelector('.ks-entry-loading');
  assert.equal(loading.querySelector('[role="status"]').textContent, 'Učitavanje partije…');
  assert.equal(findButton(loading, 'Učitaj drugu partiju').getAttribute('href'), '/simulations');
  assert.doesNotMatch(screen.textContent, /Otvorena partija/);

  await React.act(async () => answer(new Response(JSON.stringify({ message: 'Podaci nisu dostupni' }), { status: 503 })));
  const error = view.container.querySelector('[data-ui-style="komanda"]').querySelector('[role="alert"]');
  assert.match(error.textContent, /Podaci nisu dostupni/);
  assert.equal(findButton(error, 'Učitaj drugu partiju').getAttribute('href'), '/simulations');
  await click(findButton(error, 'Pokušaj ponovo'));
  assert.match(view.container.textContent, /Otvorena partija/);
});

test('GM iz direktnog linka za novu igru daje objašnjenje i ostavlja izbor SP ili MP', async (t) => {
  const { view } = await open(t, '/simulations/new?mode=gm');
  assert.match(view.container.textContent, /je pauziran/);
  assert.equal(view.container.querySelectorAll('.mm-tile[aria-disabled="true"]').length, 2);
  await click(findButton(view.container, 'Samostalna igra'));
  // Jedini mogući scenarij se bira sam (REQ-SW-1438).
  await click(findButton(view.container, 'Vodi ovu državu'));
  assert.match(view.container.querySelector('.ng-summary').textContent, /Balkanika.*Tvoja država.*Republika Alfa/);
});

test('domaćin dobija potvrdu prisustva, a gost oporavak veze i ponovni ulaz', async (t) => {
  const previousLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('http://192.168.1.5:5173/simulations/642') });
  t.after(() => previousLocation ? Object.defineProperty(globalThis, 'location', previousLocation) : delete globalThis.location);
  const lobby = { result: present([host.id]) };
  const { view, writes } = await open(t, '/simulations/642/armies/5', { lobby });
  await click(view.container.querySelectorAll('.pe-seat')[0]);
  assert.deepEqual(writes, [{ id: 1, method: 'POST' }]);
  assert.match(view.container.textContent, /Igraš kao Ana.*Čekamo: Marko/);
  assert.match(view.container.textContent, /Ulaz sa drugog računara/);
  assert.equal(view.container.querySelector('input').value, 'http://192.168.1.5:5173/simulations/642');
  assert.doesNotMatch(view.container.textContent, /Otvorena partija/);
  await click(findButton(view.container, 'Promijeni igrača'));
  assert.match(view.container.textContent, /Izaberi igrača/);
  await click(view.container.querySelectorAll('.pe-seat')[1]);
  assert.match(view.container.textContent, /Igraš kao Marko/);
  lobby.error = true;
  await pause(2050);
  assert.match(view.container.textContent, /Posljednje poznato.*Ulazak u partiju čeka novu uspješnu provjeru/);
  lobby.error = false;
  lobby.result = present([host.id, guest.id]);
  await click(findButton(view.container, 'Pokušaj ponovo'));
  assert.match(view.container.textContent, /Svi igrači su prisutni/);
  await pause(1550);
  assert.match(view.container.textContent, /Otvorena partija/);
  assert.equal(view.location.pathname, '/simulations/642/armies/5');
  lobby.result = present([guest.id]);
  await click(findButton(view.container, 'Nazad u Biblioteku'));
  const mpRow = view.container.querySelectorAll('.mm-library-item').find((item) => item.textContent.includes(mp.name));
  await click(mpRow);
  await click(findButton(view.container, 'Nastavi kao Marko'));
  assert.match(view.container.textContent, /Čekaonica.*Igraš kao Marko.*Čekamo: Ana/);
  assert.doesNotMatch(view.container.textContent, /Otvorena partija/);
  assert.deepEqual(writes, [{ id: 1, method: 'POST' }, { id: 1, method: 'DELETE' }, { id: 2, method: 'POST' }]);
});

test('domaćin na localhostu dobija mrežnu adresu u čarobnjaku i tačnu vezu na izboru igrača', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('http://localhost:5173') });
  t.after(() => original ? Object.defineProperty(globalThis, 'location', original) : delete globalThis.location);

  await t.test('čarobnjak mrežne igre prikazuje adresu Biblioteke', async (part) => {
    const { view } = await open(part, '/simulations/new?mode=multiplayer');
    const panel = view.container.querySelector('.pe-join-panel');
    assert.equal(panel.querySelector('input').value, 'http://192.168.1.45:5173/simulations');
    assert.equal(panel.querySelector('select').querySelectorAll('option').length, 2);
    await click(findButton(panel, 'Označi adresu'));
    assert.match(panel.textContent, /Kopiraj je sa Ctrl\+C/);
  });

  await t.test('izbor igrača prikazuje adresu konkretne partije', async (part) => {
    const { view } = await open(part, '/simulations/642');
    assert.equal(view.container.querySelector('.pe-join-panel').querySelector('input').value, 'http://192.168.1.45:5173/simulations/642');
  });
});
