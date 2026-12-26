import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1439 (Issue #890): veliki trenutak se otvara prije Hronike, zatvara tastaturom i klikom i ne ponavlja se.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const useTurnFlow = load('hooks/useTurnFlow.js').default;
const TurnFlowLayers = load('components/shell/TurnFlowLayers.jsx').default;
const ChroniclePopup = load('components/chronicle/ChroniclePopup.jsx').default;
const { TurnReplayProvider } = load('context/TurnReplayContext.jsx');
const { TurnReportProvider } = load('context/TurnReportContext.jsx');
const { writeSeat } = load('utils/multiplayerSeat.js');
const { announceTurnAdvanced } = load('utils/chronicleUi.js');
const { momentStates, resolveMomentKey } = load('utils/turnReport/bigMomentUi.js');
const h = React.createElement;

const session = new Map();
globalThis.sessionStorage ??= { getItem: (key) => session.get(key) ?? null, setItem: (key, value) => session.set(key, String(value)), removeItem: (key) => session.delete(key) };

const moment = {
  key: 'rat', kind: 'war', turnNumber: 5, isMine: true, title: 'Alfa i Beta su u ratu', consequence: 'Ratuješ protiv: Beta.', link: { kind: 'war', id: 7 },
  sides: [{ name: 'Alfa', color: '#aa3322', states: [] }, { name: 'Beta', color: null, states: ['Gama'] }]
};
const report = (turnNumber, extra = {}) => ({
  turnNumber, isCurrent: true, year: 1960, month: 5, moment: null, chronicle: null,
  states: [{ id: 1, name: 'Alfa', isGone: false, spent: [], actions: [], expired: [], metrics: null, cash: null }], ...extra
});
const edition = (turnNumber) => ({ turnNumber, month: 5, year: 1960, headline: 'Vijest', stats: [], briefs: [], stories: [], editorial: null, lead: { key: 'a', category: 'war', title: 'Vijest', body: 'Tekst.', links: [] } });
const simulation = (turnNumber) => ({ id: 9, name: 'Partija', turnNumber, currentYear: 1960, currentMonth: 5, states: [{ id: 1, name: 'Alfa', startingBudgetEur: 1000 }] });
const PLAYER = { usesSeats: true, isLoading: false, player: { id: 3 }, ownsState: () => true };
const MARKERS = { 'armiskop.chronicle.read.9': '4', 'armiskop.turn-report.read.9.3': '4', 'armiskop.big-moment.seen.9.3': '4' };
const settle = () => React.act(() => new Promise((resolve) => setTimeout(resolve, 25)));

function Shell({ api }) {
  const [current, setCurrent] = React.useState(simulation(api.turn));
  const flow = useTurnFlow(9, PLAYER, { simulation: current, replace: setCurrent, isTutorial: Boolean(api.isTutorial) });
  api.advance = () => {
    flow.onAdvanced(simulation(api.turn));
    announceTurnAdvanced(9);
  };
  return h(TurnReplayProvider, { value: flow.replay.controls }, h(TurnReportProvider, { value: flow.report.controls },
    h('button', { id: 'potez' }, 'Završi potez'), h(ChroniclePopup, { simulationId: 9 }), h(TurnFlowLayers, { simulationId: 9, turnNumber: current.turnNumber, flow })));
}

async function open(t, { markers = {}, ...data } = {}) {
  const original = { fetch: globalThis.fetch, dispatchEvent: globalThis.dispatchEvent };
  const api = { turn: 4, report: report(4), edition: edition(4), ...data };
  globalThis.dispatchEvent = (event) => document.dispatchEvent(event);
  globalThis.fetch = async (url) => {
    const { pathname } = new URL(url);
    const reply = (body, status = 200) => new Response(JSON.stringify(status === 200 ? { data: body } : { message: 'Greška.' }), { status });
    if (pathname.endsWith('/turn-report')) return api.report === 'greska' ? reply(null, 500) : reply(api.report);
    if (pathname.endsWith('/editions/latest')) return reply(api.edition);
    if (pathname.endsWith('/wars')) return reply({ wars: [] });
    return reply(null, 500);
  };
  Object.entries({ ...MARKERS, ...markers }).forEach(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)));
  writeSeat(9, 3);
  const view = await mount(h(Shell, { api }));
  t.after(async () => {
    if (view.container.parentNode) await view.unmount();
    Object.assign(globalThis, original);
    Object.keys(MARKERS).forEach((key) => localStorage.removeItem(key));
  });
  await settle();
  const shown = () => ['.gs-moment', '.chronicle-modal', '.gs-turn-transition', '.turn-report'].filter((selector) => document.body.querySelector(selector));
  const advance = async (next) => {
    Object.assign(api, { turn: 5, edition: edition(5), report: report(5, { moment }) }, next);
    await React.act(async () => api.advance());
    await settle();
  };
  return { api, view, shown, advance, screen: () => document.body.querySelector('.gs-moment') };
}

test('trenutak ide prije Hronike, a Enter, Esc i klik ga zatvaraju i vraćaju fokus', async (t) => {
  for (const finish of [() => press('Enter'), () => press('Escape'), (screen) => click(screen)]) {
    const game = await open(t);
    document.getElementById('potez').focus();
    await game.advance({ edition: edition(4) });
    assert.deepEqual(game.shown(), ['.gs-moment']);
    for (const part of [/Objava rata · Maj 1960/, /Alfa i Beta su u ratu/, /Ratuješ protiv: Beta\./, /Gama/]) assert.match(game.screen().textContent, part);
    assertSameNode(document.activeElement, findButton(game.screen(), 'Nastavi'));
    await finish(game.screen());
    await settle();
    assert.deepEqual(game.shown(), ['.turn-report'], 'poslije trenutka slijedi izvještaj');
    await press('Escape');
    await settle();
    assertSameNode(document.activeElement, document.getElementById('potez'));
    await game.view.unmount();
  }
});

test('Hronika čeka da se trenutak zatvori', async (t) => {
  const game = await open(t);
  await game.advance();
  assert.deepEqual(game.shown(), ['.gs-moment']);
  await press('Escape');
  await settle();
  assert.deepEqual(game.shown(), ['.chronicle-modal']);
});

test('osvježena stranica ne ponavlja trenutak, a nepročitan potez ga pokazuje', async (t) => {
  const current = { turn: 5, report: report(5, { moment }), edition: edition(5) };
  const markers = { 'armiskop.chronicle.read.9': '5', 'armiskop.turn-report.read.9.3': '5' };
  const missed = await open(t, { ...current, markers });
  assert.deepEqual(missed.shown(), ['.gs-moment']);
  assert.equal(localStorage.getItem('armiskop.big-moment.seen.9.3'), '5', 'pamti se čim se prikaže');
  await missed.view.unmount();
  const again = await open(t, { ...current, markers: { ...markers, 'armiskop.big-moment.seen.9.3': '5' } });
  assert.deepEqual(again.shown(), []);
  await again.view.unmount();
  const firstVisit = await open(t, { ...current, markers: { ...markers, 'armiskop.big-moment.seen.9.3': null } });
  assert.deepEqual(firstVisit.shown(), [], 'prva posjeta samo pamti zatečeni potez');
});

test('bez trenutka, uz grešku i u tutorijalu potez teče kao i ranije', async (t) => {
  const calm = await open(t);
  await calm.advance({ report: report(5) });
  assert.deepEqual(calm.shown(), ['.chronicle-modal']);
  await calm.view.unmount();
  const broken = await open(t);
  await broken.advance({ report: 'greska' });
  assert.deepEqual(broken.shown(), ['.chronicle-modal']);
  await broken.view.unmount();
  const lesson = await open(t, { isTutorial: true });
  await lesson.advance({ edition: edition(4) });
  assert.deepEqual(lesson.shown(), []);
});

test('tastatura, dug spisak država i trajanje ulaska', () => {
  assert.equal(resolveMomentKey({ key: 'Enter' }, false), 'close');
  assert.equal(resolveMomentKey({ key: 'Enter' }, true), 'keep', 'Enter na radnji otvara radnju');
  assert.equal(resolveMomentKey({ key: 'Enter', repeat: true }, false), 'ignore');
  assert.equal(resolveMomentKey({ key: 'F5' }, false), null);
  assert.deepEqual(momentStates({ states: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }).slice(-2), ['f', 'i još 2']);
  const css = readFileSync(new URL('../../../frontend/src/styles/big-moment.css', import.meta.url), 'utf8');
  const times = [...css.matchAll(/animation: gs-moment-\w+ (\d+)ms [^;]*?(?:(\d+)ms )?both/g)].map(([, duration, delay = 0]) => Number(duration) + Number(delay));
  assert.ok(times.length === 2 && Math.max(...times) <= 400, String(times));
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.gs-moment-side, \.gs-moment-center \{ animation: none; \} \}/);
});
