import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';

const src = (name) => fileURLToPath(new URL(`../../frontend/src/${name}`, import.meta.url));
const load = (name) => loadFrontendModule(src(name));
const { Routes, Route, useLocation } = requireFrontend('react-router-dom');
const { MultiplayerProvider, useMultiplayer } = load('context/MultiplayerContext.jsx');
const { setModuleView, CLASSIC_VIEW, KOMANDA_VIEW } = load('utils/uiModules.js');
const { PROPOSAL_EVENT } = load('utils/multiplayerSeat.js');
const { OPEN_ITEMS_CHANGED_EVENT } = load('utils/dispatchUi.js');
const Page = load('pages/SimulationHomePage.jsx').default;
const Shell = load('components/shell/GameShell.jsx').default;
const Workspace = load('components/diplomacy/relations/RelationsWorkspace.jsx').default;
const StyleScope = load('components/komanda/StyleScope.jsx').default;
const h = React.createElement;
const PATH = '/simulations/7';

const states = [{ id: 5, name: 'Moja država', playerId: 1, color: '#247BB4' }, { id: 9, name: 'Susjedna država', color: '#A45A56' }];
const mail = { id: 'offer-19', kind: 'trade', title: 'Trgovinski sporazum', toStateId: 5, toName: states[0].name,
  fromStateId: 9, fromName: states[1].name, offerId: 19, type: 'treaty_offer', deadlineTurn: 9, terms: { durationTurns: 4, text: 'Žito za ugalj' } };
const wars = [{ id: 38, name: 'Granični rat', participants: [], peaceAwaitingPlayerIds: [1] }];
const pending = Array.from({ length: 26 }, (_, index) => ({
  id: index + 101, stateId: 5, stateName: states[0].name, summary: `Odluka ${index + 1}`, expiresTurn: 10 + index, kind: 'exile_unit_formation'
}));
pending.push({ id: 222, stateId: 5, stateName: states[0].name, summary: 'Preporuka KF za budžet', expiresTurn: 8, kind: 'confederation_budget_request' });
const edition = { turnNumber: 7, month: 4, year: 1960, lead: { category: 'war', title: 'Vijest od posljednjeg poteza', body: 'Na granici je potpisan sporazum.' },
  stories: [{ category: 'economy', title: 'Nova fabrika u gradu' }] };
const map = {
  map: { cols: 4, rows: 2, landCells: [0, 1, 2, 3, 4, 5, 6, 7], holders: [5, 5, 5, 9, 5, 9, 9, 9],
    officials: [5, 5, 5, 9, 5, 9, 9, 9], anchors: {} },
  states, cities: [{ id: 13, name: 'Glavni grad', stateId: 5, cell: 1, isCapital: true }], fog: { visibleCells: [0, 1, 2, 4] }, battles: []
};

const find = (container, selector) => {
  const element = container.querySelector(selector);
  assert.ok(element, selector);
  return element;
};

function Talks() {
  const access = useMultiplayer();
  const { search } = useLocation();
  const offerId = new URLSearchParams(search).get('offer');
  assert.equal(offerId, String(mail.offerId));
  const record = {
    state: { ...states[0], reputation: 50 }, states, formerStates: [], turnNumber: 8, treaties: [], unifications: [],
    relations: [{ stateId: 9, name: states[1].name, value: 12, forecast: { change: 0 }, warIds: [], confederationWarIds: [] }],
    offers: [{ ...mail, id: mail.offerId, status: 'pending' }], awaiting: { decisions: [], negotiations: [] },
    unificationOptions: [], casusBelli: [], wars: [], confederationWars: [], pairEvents: [], events: [], hostedEmbassies: []
  };
  return h(StyleScope, null, h(Workspace, { simulationId: '7', stateId: 5, record, access, desk: true, canAct: true, handlers: {} }));
}

async function openHeadquarters(t, model, search = '') {
  const oldFetch = globalThis.fetch;
  const methodCalls = [];
  globalThis.localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  const oldSession = globalThis.sessionStorage;
  const session = new Map([['armiskop:offers-opened:7', '8']]);
  globalThis.sessionStorage = { getItem: (key) => session.get(key), setItem: (key, value) => session.set(key, value) };
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname.replace('/api' + PATH, '');
    const method = options.method ?? 'GET';
    let code = 200;
    let data;
    if (!path) data = { id: 7, mode: model.mode, name: 'Naša partija', turnNumber: 8, players: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Milan' }], states };
    else if (path === '/multiplayer/status') {
      if (model.offline) code = 503;
      data = model.status;
    } else if (path === '/multiplayer/ready') {
      methodCalls.push(method);
      if (options.body) assert.equal(JSON.parse(options.body).expectedTurnNumber, 8);
      model.status = { ...model.status, players: [{ id: 1, ready: method === 'POST' }, { id: 2, ready: false }] };
      data = { status: model.status };
    } else if (path === '/multiplayer/command-summary') {
      if (model.summaryFailure) code = 503;
      data = model.summary;
    } else if (path === '/pending-decisions/open') data = { pending: model.pending ?? [] };
    else if (path === '/wars') data = { wars: model.wars ?? [] };
    else if (path === '/chronicle/editions/latest') data = edition;
    else if (path === '/map') data = map;
    else code = 404;
    return new Response(JSON.stringify({ data, message: 'Podaci nisu dostupni.' }), { status: code });
  };
  const routes = h(Routes, null, h(Route, { path: PATH.replace('/7', '/:simulationId'), element: h(Page) }),
    h(Route, { path: PATH + '/states/:stateId', element: h(Talks) }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h(Shell, { simulationId: 7 }, routes)), { path: PATH + search });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = oldFetch;
    globalThis.localStorage.removeItem('armiskop.multiplayer.seat.7');
    globalThis.sessionStorage = oldSession;
    setModuleView('headquarters', KOMANDA_VIEW);
  });
  return { ...view, methodCalls };
}

const status = () => ({ turnNumber: 8, players: [{ id: 1, ready: false }, { id: 2, ready: false }], proposals: [] });

test('SP otvara tačne pregovore iz prve odluke i vraća izbor, dug red i fokus', async (t) => {
  const summary = { incomingMail: [mail], wars, counts: { incomingOffers: 1, peaceOffers: 1, pendingDecisions: pending.length } };
  const model = { mode: 'single_player', status: status(), summary, pending, wars };
  const view = await openHeadquarters(t, model, '?pregled=1');
  const container = view.container;
  assert.ok(findButton(container, 'Završi potez'));
  const lead = find(container, '.ks-hq-lead');
  assert.match(lead.textContent, /Uskoro dospijeva · potez 9/);
  assert.match(lead.textContent, /važi od poteza 8 do poteza 12/);
  assert.match(find(container, '.ks-hq-queue-scroll').textContent, /Odluka 26/);
  assert.match(find(container, '[data-hq-row="decisions-222"]').textContent, /Informacija/);
  assert.ok(find(container, '.so-minimap-fog'));
  assert.match(find(container, '.hq-edition-lead').textContent, /Vijest od posljednjeg potezaNa granici je potpisan sporazum/);
  assert.match(find(container, '.hq-edition-other').textContent, /Nova fabrika u gradu/);
  assert.equal(findButton(container, 'Otvori hroniku').getAttribute('href'), PATH + '/chronicle?turn=7');
  const open = findButton(lead, 'Otvori pregovore');
  await click(open);
  assert.match(container.textContent, /Žito za ugalj/);
  const back = findButton(container, 'Nazad u Središte');
  assert.equal(back.getAttribute('href'), PATH + '?pregled=1&odluka=offers-offer-19');
  await click(back);
  assertSameNode(document.activeElement, find(container, '[data-hq-row="offers-offer-19"]'));
  const peace = find(container, '[data-hq-row="peace-38"]');
  const query = new URL(peace.getAttribute('href'), 'https://example.test').searchParams;
  assert.deepEqual([...query.keys()], ['tab', 'from']);
  assert.equal(query.get('tab'), 'negotiations');
  const { buildWarCrumbs } = load('utils/warScreenUi.js');
  assert.equal(buildWarCrumbs(7, { id: 38, name: 'Rat' }, null, query)[0].to, PATH + '?pregled=1&odluka=peace-38');
});

test('MP zadržava podatke pri prekidu, potvrđuje i povlači spremnost te vraća stari prikaz', async (t) => {
  const model = { mode: 'multiplayer', status: status(), summary: { incomingMail: [], counts: {} } };
  const { container, methodCalls } = await openHeadquarters(t, model, '?odluka=offers-offer-99');
  assert.match(container.textContent, /Ništa ne čeka/);
  assert.match(container.textContent, /Vijest od posljednjeg poteza/);
  assert.ok(findButton(container, 'Otvori mapu'));
  assertSameNode(document.activeElement, find(find(container, '.ks-hq-panel-head'), 'h2'));
  await click(findButton(container, 'Spreman za potez'));
  await click(findButton(container, 'Povuci spremnost'));
  assert.deepEqual(methodCalls, ['POST', 'DELETE']);

  model.offline = true;
  model.summaryFailure = true;
  await React.act(async () => {
    document.dispatchEvent(new Event(PROPOSAL_EVENT, { bubbles: true }));
    document.dispatchEvent(new CustomEvent(OPEN_ITEMS_CHANGED_EVENT, { bubbles: true, detail: { simulationId: 7 } }));
  });
  assert.match(container.textContent, /Veza je prekinuta/);
  assert.match(container.textContent, /Zastarjelo stanje/);
  assert.match(container.textContent, /Vijest od posljednjeg poteza/);
  assert.ok(find(container, '.so-minimap'));
  await React.act(async () => setModuleView('headquarters', CLASSIC_VIEW));
  assert.ok(!container.querySelector('.ks-hq'));
  assert.ok(find(container, '.hq-tasks'));
  assert.ok(findButton(container, 'Otvori hroniku'));
});

test('kadar Središta prati širinu panela uz isti centar teritorije', async (t) => {
  const previous = globalThis.ResizeObserver;
  let measure;
  globalThis.ResizeObserver = class ResizeObserver {
    constructor(onResize) { measure = onResize; }
    observe() {}
    disconnect() {}
  };
  t.after(() => {
    if (previous) globalThis.ResizeObserver = previous;
    else delete globalThis.ResizeObserver;
  });
  const view = await openHeadquarters(t, { mode: 'single_player', status: status(), summary: {} });
  const svg = find(view.container, '.so-minimap');
  const readBox = () => svg.getAttribute('viewBox').split(' ').map(Number);
  const [x, , width] = readBox();
  await React.act(async () => measure([{ contentRect: { width: 1350, height: 500 } }]));
  const [fittedX, , fittedWidth, fittedHeight] = readBox();
  assert.ok(Math.abs(fittedWidth / fittedHeight - 2.7) < 1e-6);
  assert.ok(Math.abs(x + width / 2 - fittedX - fittedWidth / 2) < 1e-6);
  assert.ok(fittedWidth > width);
  assert.ok(find(svg, '.hq-map-capital'));
});
