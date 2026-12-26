import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1383 (Issue #880): Hronika, pa izvještaj koji ostaje otvoren; dosije odluke ne iskače preko njih.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const useTurnFlow = load('hooks/useTurnFlow.js').default;
const usePendingDecisionQueue = load('hooks/usePendingDecisionQueue.js').default;
const TurnFlowLayers = load('components/shell/TurnFlowLayers.jsx').default;
const ChroniclePopup = load('components/chronicle/ChroniclePopup.jsx').default;
const { TurnReplayProvider } = load('context/TurnReplayContext.jsx');
const { TurnReportProvider, useTurnReportControls } = load('context/TurnReportContext.jsx');
const { writeSeat } = load('utils/multiplayerSeat.js');
const { announceTurnAdvanced } = load('utils/chronicleUi.js');
const { buildReportView, selectTasks } = load('utils/turnReport/turnReportView.js');
const { shouldOpenReport } = load('utils/turnReport/turnReportFlow.js');
const h = React.createElement;

const session = new Map();
globalThis.sessionStorage ??= { getItem: (key) => session.get(key) ?? null, setItem: (key, value) => session.set(key, String(value)), removeItem: (key) => session.delete(key) };

const cash = (change, extra = {}) => ({
  before: 1000, after: 1000 + change, change, announcedAfter: 1000 + change,
  rows: change ? [{ key: 'income:city_tax', kind: 'income', category: 'city_tax', label: 'Porez gradova', amount: change, announced: change }] : [], ...extra
});
const metrics = { before: { territory: 100, population: 10, armyPoints: 5, soldiers: 2 }, after: { territory: 90, population: 10, armyPoints: 6, soldiers: 2 } };
const state = (id, name, change, extra = {}) => ({ id, name, isGone: false, spent: [], actions: [], expired: [], metrics, cash: cash(change), ...extra });
const report = (turnNumber, states = [state(1, 'Alfa', 250)]) => ({
  turnNumber, isCurrent: true, year: 1960, month: 5, states,
  chronicle: { turnNumber, homeTotal: 1, home: [{ key: 'a', title: 'Alfa otvara fabriku', body: 'Pogon radi.', stateIds: [1] }], world: { key: 'b', title: 'Mir na sjeveru', body: 'Sporazum važi.' } }
});
const edition = (turnNumber) => ({ turnNumber, month: 5, year: 1960, headline: 'Vijest', stats: [], briefs: [], stories: [], editorial: null, lead: { key: 'a', category: 'war', title: 'Vijest', body: 'Tekst.', links: [] } });
const simulation = (turnNumber) => ({ id: 9, name: 'Partija', turnNumber, currentYear: 1960, currentMonth: 5, states: [{ id: 1, name: 'Alfa', startingBudgetEur: 1000 }] });
const decision = { id: 5, stateId: 1, stateName: 'Alfa', post: 'premier', kind: 'declare_war', summary: 'Povećaj porez', expiresTurn: 6 };

function Queue() {
  const controls = useTurnReportControls();
  const queue = usePendingDecisionQueue(9, { isHeld: Boolean(controls?.isBlocking), coveredTurn: controls?.coveredTurn ?? null });
  return h('div', null, queue.current ? h('p', { className: 'dosije' }, queue.current.summary) : null,
    controls ? h('button', { onClick: controls.open }, 'Izvještaj poteza') : null);
}

const PLAYER = { usesSeats: true, isLoading: false, player: { id: 3 }, ownsState: () => true };
function Shell({ api, multiplayer = PLAYER, isTutorial = false }) {
  const [current, setCurrent] = React.useState(simulation(api.data.turn));
  const flow = useTurnFlow(9, multiplayer, { simulation: current, replace: setCurrent, isTutorial });
  api.advance = (turnNumber) => {
    flow.onAdvanced(simulation(turnNumber));
    announceTurnAdvanced(9);
  };
  return h(TurnReplayProvider, { value: flow.replay.controls }, h(TurnReportProvider, { value: flow.report.controls },
    h(Queue), h(ChroniclePopup, { simulationId: 9 }), h(TurnFlowLayers, { simulationId: 9, turnNumber: current.turnNumber, flow })));
}

const KEYS = ['armiskop.chronicle.read.9', 'armiskop.turn-report.read.9.3'];
const settle = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 25)));

async function open(t, { data = {}, markers = ['4', '4'], ...props } = {}) {
  const original = { fetch: globalThis.fetch, dispatchEvent: globalThis.dispatchEvent };
  const api = { data: { turn: 4, edition: edition(4), report: report(4), pending: [], ...data } };
  globalThis.dispatchEvent = (event) => document.dispatchEvent(event);
  globalThis.fetch = async (url) => {
    const { pathname } = new URL(url);
    const reply = (body, status = 200) => new Response(JSON.stringify(status === 200 ? { data: body } : { message: body }), { status });
    if (pathname.endsWith('/turn-report')) return api.data.report === 'greska' ? reply('Server ne odgovara.', 500) : reply(api.data.report);
    if (pathname.endsWith('/editions/latest')) return reply(api.data.edition);
    if (pathname.endsWith('/pending-decisions/open')) return reply({ turnNumber: api.data.turn, pending: api.data.pending });
    if (pathname.endsWith('/command-summary')) return reply({
      counts: {}, states: [], wars: [], incomingMail: [], tasks: {
        turnNumber: api.data.turn, failedSources: [], items: api.data.pending.map((entry) => ({
          key: `decision:${entry.id}`, source: 'decision', urgency: 'waiting', title: entry.summary, detail: '', deadlineTurn: entry.expiresTurn,
          stateId: entry.stateId, stateName: entry.stateName, count: 1, target: { type: 'decision', id: entry.id }
        }))
      }
    });
    if (pathname.endsWith('/wars')) return reply({ wars: [] });
    return reply('Nema mape.', 500);
  };
  KEYS.forEach((key, index) => (markers[index] === null ? localStorage.removeItem(key) : localStorage.setItem(key, markers[index])));
  sessionStorage.setItem('armiskop:dispatch-opened:9', '4');
  writeSeat(9, 3);
  const view = await mount(h(Shell, { api, ...props }));
  t.after(async () => {
    if (view.container.parentNode) await view.unmount();
    Object.assign(globalThis, original);
    KEYS.forEach((key) => localStorage.removeItem(key));
    sessionStorage.removeItem('armiskop:dispatch-opened:9');
  });
  await settle();
  const shown = () => ['.gs-turn-replay', '.chronicle-modal', '.gs-turn-transition', '.turn-report', '.dosije'].filter((selector) => document.body.querySelector(selector));
  const advance = async (turn, next = {}) => {
    Object.assign(api.data, { turn, edition: edition(turn), report: report(turn), ...next });
    await React.act(async () => api.advance(turn));
    await settle();
  };
  return { view, api, shown, advance, dialog: () => document.body.querySelector('.turn-report') };
}

test('poslije Hronike slijedi izvještaj, ostaje otvoren i ne otvara dosije preko sebe', async (t) => {
  const game = await open(t);
  assert.deepEqual(game.shown(), [], 'zatečeni izvještaj se ne otvara sam');
  await game.advance(5, { pending: [decision] });
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
  await press('Escape');
  await settle();
  assert.deepEqual(game.shown(), ['.turn-report']);
  const { textContent } = game.dialog();
  for (const part of [/Izvještaj poteza 5/, /Alfa · Maj 1960/, /Stvarno stanje1\.250 EUR▲ 250 EUR/, /Najavljeno je bilo1\.250 EURTačno kako je najavljeno\./, /Traži odgovor1Povećaj porez/, /Kod nasAlfa otvara fabriku/, /Iz svijetaMir na sjeveru/]) assert.match(textContent, part);
  assertSameNode(document.activeElement, findButton(game.dialog(), 'Riješi zahtjeve'));
  await press('Escape');
  await settle();
  assert.deepEqual(game.shown(), [], 'zahtjeve je izvještaj već pokazao, pa dosije ne iskače');
  assert.equal(localStorage.getItem(KEYS[1]), '5');
  await click(findButton(document.body, 'Izvještaj poteza'));
  assert.deepEqual(game.shown(), ['.turn-report']);
});

test('nedovršen izvještaj se poslije osvježavanja otvara ponovo, zatvoren ne', async (t) => {
  const unread = await open(t, { data: { turn: 5, edition: edition(5), report: report(5) }, markers: ['5', '4'] });
  assert.deepEqual(unread.shown(), ['.turn-report']);
  await press('Escape');
  const read = await open(t, { data: { turn: 5, edition: edition(5), report: report(5) }, markers: ['5', '5'] });
  assert.deepEqual(read.shown(), []);
});

test('bez novog izdanja izvještaj ne čeka, a vijesti kažu da izdanje nije stiglo', async (t) => {
  const game = await open(t);
  await game.advance(5, { edition: edition(4), report: { ...report(5, [state(1, 'Alfa', 0)]), chronicle: null } });
  assert.deepEqual(game.shown(), ['.turn-report']);
  assert.match(game.dialog().textContent, /bez promjene/);
  assert.match(game.dialog().textContent, /U ovom obračunu nije bilo prihoda ni rashoda\./);
  assert.match(game.dialog().textContent, /Izdanje Hronike za ovaj potez još nije stiglo\./);
  assert.match(game.dialog().textContent, /Ništa ne čeka tvoj odgovor\./);
  assertSameNode(document.activeElement, findButton(game.dialog(), 'Na Središte'));
});

test('prvi potez: prije njega stoji objašnjenje, a poslije njega se izvještaj otvara', async (t) => {
  const game = await open(t, { data: { turn: 0, edition: edition(0), report: null }, markers: ['0', null] });
  await click(findButton(document.body, 'Izvještaj poteza'));
  assert.match(game.dialog().textContent, /Još nema izvještaja/);
  await press('Escape');
  await game.advance(1);
  await press('Escape');
  await settle();
  assert.deepEqual(game.shown(), ['.turn-report']);
});

test('bez izvještaja ostaju kratki sažetak i dosije, kao i do sada', async (t) => {
  const game = await open(t);
  await game.advance(5, { edition: edition(4), report: 'greska', pending: [decision] });
  assert.deepEqual(game.shown(), ['.gs-turn-transition', '.dosije']);
  await press('Escape');
  await click(findButton(document.body, 'Izvještaj poteza'));
  await settle();
  assert.match(game.dialog().textContent, /Izvještaj nije učitanServer ne odgovara\./);
});

test('GM partija nema izvještaj, a tutorijal ga ne otvara sam', async (t) => {
  const gm = await open(t, { multiplayer: { usesSeats: false }, markers: ['4', null] });
  localStorage.setItem(KEYS[0], '4');
  await gm.advance(5, { edition: edition(4) });
  assert.ok(!gm.shown().includes('.turn-report') && !findButton(document.body, 'Izvještaj poteza'));
  await gm.view.unmount();
  const lesson = await open(t, { isTutorial: true });
  await lesson.advance(5, { edition: edition(4) });
  assert.deepEqual(lesson.shown(), []);
  assert.equal(localStorage.getItem(KEYS[1]), '5');
});

test('više država: zbir na prvoj kartici, a svaka država posebno', () => {
  const states = [state(1, 'Alfa', 250, { expired: [{ type: 'offer', id: 1, title: 'Trgovina' }], spent: [{ category: 'factory_investment', label: 'Fabrike', amount: 40 }] }),
    state(2, 'Beta', -100, { cash: cash(-100, { announcedAfter: 940 }), spent: [{ category: 'factory_investment', label: 'Fabrike', amount: 60 }] })];
  const all = buildReportView(report(5, states));
  assert.deepEqual(all.tabs.map((tab) => tab.label), ['Sve države', 'Alfa', 'Beta']);
  assert.deepEqual([all.cash.after, all.cash.announced, all.cash.change, all.cash.total], ['2.150 EUR', '2.190 EUR', '▲ 150 EUR', '+150']);
  assert.equal(all.cash.verdict, '40 EUR manje od najave.');
  assert.deepEqual(all.expired.map((item) => item.state), ['Alfa']);
  assert.deepEqual(all.spent.map((row) => row.amount), ['100']);
  assert.deepEqual(all.metrics.map((metric) => metric.change), ['▼ 20 km²', 'bez promjene', '▲ 2', 'bez promjene']);
  const beta = buildReportView(report(5, states), '2');
  assert.deepEqual([beta.title, beta.expired.length, beta.home.length, beta.cash.total], ['Beta', 0, 0, '−100']);
  assert.equal(buildReportView(report(5, [states[0]])).tabs.length, 0);
  const rows = [{ key: 'a', states: [{ id: 1 }] }, { key: 'b', states: [{ id: 2 }] }, { key: 'c', states: [] }, { key: 'd', states: [], info: true }];
  assert.deepEqual(selectTasks(rows, 2).map((row) => row.key), ['b', 'c']);
  assert.equal(selectTasks(rows, null).length, 3);
});

test('izvještaj se otvara samo za potez koji igrač još nije vidio', () => {
  assert.equal(shouldOpenReport({ turnNumber: 5, marker: 4, isFreshTurn: false }), true);
  assert.equal(shouldOpenReport({ turnNumber: 5, marker: 5, isFreshTurn: true }), false);
  assert.equal(shouldOpenReport({ turnNumber: 5, marker: null, isFreshTurn: false }), false);
  assert.equal(shouldOpenReport({ turnNumber: 5, marker: null, isFreshTurn: true }), true);
});
