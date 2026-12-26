import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1209 (Issue #582): stanje i vlasništvo partije pod sporom ili prekinutom vezom.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { MultiplayerProvider, useMultiplayer } = load('context/MultiplayerContext.jsx');
const GameHud = load('components/shell/GameHud.jsx').default;
const { PROPOSAL_EVENT } = load('utils/multiplayerSeat.js');
globalThis.dispatchEvent = (event) => document.dispatchEvent(event);

const status = (turnNumber, extra = {}) => ({ turnNumber, processing: false, proposals: [], players: [{ id: 1, name: 'Ana', ready: false }], seat: { state: 'mine' }, ...extra });
const game = (id) => ({ id, name: `Partija ${id}`, mode: 'multiplayer', players: [{ id: 1, name: 'Ana' }], states: [], armies: [] });

// Dvije partije sa istim brojem igrača: test sam odgovara na svaki zahtjev i mijenja partiju bez gašenja providera.
async function open(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const calls = [];
  globalThis.fetch = (url, { signal } = {}) => new Promise((resolve, reject) => {
    const call = { path: String(url).split('/simulations/')[1], isOpen: true };
    const finish = (settleCall) => React.act(async () => { call.isOpen = false; settleCall(); });
    call.answer = (data) => finish(() => resolve(new Response(JSON.stringify({ data }))));
    call.fail = () => finish(() => reject(new TypeError('Failed to fetch')));
    signal?.addEventListener('abort', () => { call.isOpen = false; });
    calls.push(call);
  });
  for (const id of [7, 8]) localStorage.setItem(`armiskop.multiplayer.seat.${id}`, '1');
  const view = { calls };
  function Probe() {
    view.multiplayer = useMultiplayer();
    return React.createElement(GameHud, { stateSlot: { kind: 'message', label: 'Država', text: '—' }, connectionError: view.multiplayer.connectionError });
  }
  function Root() {
    const [id, setId] = React.useState(7);
    view.openGame = (next) => React.act(async () => setId(next));
    return React.createElement(MultiplayerProvider, { simulationId: id }, React.createElement(Probe));
  }
  const root = await mount(React.createElement(Root));
  t.after(() => root.unmount());
  view.text = () => root.container.querySelector('.gs-hud-title').textContent;
  view.wait = (ms) => React.act(async () => t.mock.timers.tick(ms));
  view.of = (path) => calls.filter((call) => call.path === path);
  view.inFlight = (path) => view.of(path).filter((call) => call.isOpen).length;
  view.turn = () => view.multiplayer.status?.turnNumber ?? null;
  return view;
}

async function enter(t) {
  const view = await open(t);
  await view.of('7')[0].answer(game(7));
  return view;
}
const STATUS = '7/multiplayer/status';

test('server sporiji od intervala: jedan zahtjev u letu, a odgovor se ipak prikaže', async (t) => {
  const view = await enter(t);
  for (let round = 0; round < 3; round += 1) await view.wait(4000);
  assert.equal(view.of(STATUS).length, 1, 'zahtjevi se ne gomilaju');
  await view.of(STATUS)[0].answer(status(3));
  assert.equal(view.turn(), 3);
  await view.wait(4000);
  assert.equal(view.of(STATUS).length, 2);
});

test('obrnuti redoslijed: odgovor na radnju i noviji zahtjev se ne prepisuju starijim', async (t) => {
  const view = await enter(t);
  await view.of(STATUS)[0].answer(status(3));
  await view.wait(4000);
  await React.act(async () => view.multiplayer.setStatus(status(4)));
  await view.of(STATUS)[1].answer(status(3));
  assert.equal(view.turn(), 4, 'zakašnjela provjera ne vraća potez unazad');
  assert.equal(view.multiplayer.turnChanged, true);
  await view.wait(4000);
  await React.act(async () => globalThis.dispatchEvent(new CustomEvent(PROPOSAL_EVENT)));
  assert.equal(view.inFlight(STATUS), 1, 'događaj predloga zamjenjuje zahtjev u letu');
  await view.of(STATUS)[3].answer(status(5));
  await view.of(STATUS)[2].answer(status(4));
  assert.equal(view.turn(), 5);
});

test('osvježavanje poslije radnje čeka svjež odgovor', async (t) => {
  const view = await enter(t);
  await view.of(STATUS)[0].answer(status(3));
  let isDone = false;
  await React.act(async () => { view.multiplayer.refresh().then(() => { isDone = true; }); });
  assert.deepEqual([view.of(STATUS).length, isDone], [2, false]);
  await view.of(STATUS)[1].answer(status(3, { proposals: [{ id: 9 }] }));
  assert.deepEqual([isDone, view.multiplayer.status.proposals.length], [true, 1]);
});

test('prekid veze je vidljiv, ne izbacuje igrača i nestaje poslije oporavka', async (t) => {
  const view = await enter(t);
  await view.of(STATUS)[0].answer(status(3));
  assert.doesNotMatch(view.text(), /prekinuta/);
  await view.wait(4000);
  await view.of(STATUS)[1].fail();
  assert.match(view.text(), /Veza je prekinuta/);
  assert.deepEqual([view.turn(), view.multiplayer.player?.id, view.multiplayer.turnChanged], [3, 1, false]);
  await view.wait(4000);
  await view.wait(15000);
  assert.match(view.text(), /ne odgovara/, 'zahtjev bez odgovora ističe');
  await view.wait(4000);
  await view.of(STATUS).at(-1).answer(status(3));
  assert.doesNotMatch(view.text(), /prekinuta/);
  assert.equal(localStorage.getItem('armiskop.multiplayer.seat.7'), '1');
});

test('promjena partije: kasni odgovori stare partije ne mijenjaju stanje ni vlasništvo nove', async (t) => {
  const view = await enter(t);
  await view.of(STATUS)[0].answer(status(3));
  await view.wait(4000);
  const oldSetStatus = view.multiplayer.setStatus;
  await React.act(async () => { view.multiplayer.reloadOwnership(); });
  await view.openGame(8);
  await view.of('8')[0].answer(game(8));
  await view.of('8/multiplayer/status')[0].answer(status(1));
  await view.of('7').at(-1).answer(game(7));
  await view.of(STATUS).at(-1).answer(status(9, { seat: { state: 'busy' } }));
  await React.act(async () => oldSetStatus(status(9)));
  const { simulationName, turnChanged, lostSeat } = view.multiplayer;
  assert.deepEqual([simulationName, view.turn(), turnChanged, lostSeat], ['Partija 8', 1, false, null]);
});

test('status obrade osvježava fazu u istom ekranu i uklanja ga kada se potez objavi', async (t) => {
  const view = await enter(t);
  await view.of(STATUS)[0].answer(status(3, { processing: true, processingPhase: 'calculation' }));
  const processing = document.body.querySelector('.gs-turn-processing');
  assert.ok(processing);
  assert.match(processing.textContent, /Tekući potez3.*Sljedeći potez4/);

  await React.act(async () => {
    view.multiplayer.setStatus(status(3, { processing: true, processingPhase: 'chronicle' }));
  });
  assert.equal(document.body.querySelectorAll('.gs-turn-processing').length, 1);
  assertSameNode(document.body.querySelector('.gs-turn-processing'), processing);
  assert.equal(processing.querySelector('[aria-current="step"]').textContent, 'Hronika');

  await React.act(async () => view.multiplayer.setStatus(status(4)));
  assertSameNode(document.body.querySelector('.gs-turn-processing'), null);
});
