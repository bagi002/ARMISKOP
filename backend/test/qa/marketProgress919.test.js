import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Nabavka: pregovori i tenderi u jednom spisku „U toku“ (REQ-SW-1458, Issue #919).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildProgressRows, countAwaiting, resolveProgress, withProgress } = load('utils/procurementProgressUi.js');
const Market = load('pages/SimulationMarketPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/index.js');
const { Routes, Route } = requireFrontend('react-router-dom');
const h = React.createElement;

const timeline = { turn: 5, year: 1950, month: 4 };
const buyer = { id: 1, name: 'Republika', playerId: 1 };
const army = { id: 11, stateId: 1, name: 'Prva vojska', stateName: 'Republika', groups: [], weaponStacks: [] };
const variant = { id: 1, label: 'Manja serija', reason: '', totalValue: 2100, payNow: 700, quantity: 12, requestedQuantity: 12,
  firstDeliveryTurn: 5, lastDeliveryTurn: 7, batches: [], payments: [] };
const negotiation = (id, extra) => ({ id, stateId: 1, stateName: 'Republika', armyId: 11, origin: 'gm', status: 'offered', productName: `Model ${id}`,
  companyName: 'Zavod', quantity: 12, category: 'tanks', round: 1, createdTurn: 5, expiresTurn: 6, variants: [variant], ...extra });
const bid = { id: 71, status: 'offered', kind: 'product', companyName: 'Zavod', productName: 'Tenk', quantity: 5, unitPrice: 100, totalValue: 500,
  advanceAmount: 100, advanceShare: 0.2, firstDeliveryTurn: 6, lastDeliveryTurn: 7, attack: 1, defense: 1, health: 1, points: 1, score: 0.5 };
const tender = (id, extra) => ({ id, stateId: 1, stateName: 'Republika', armyId: 11, armyName: 'Prva vojska', category: 'tanks', quantity: 5,
  status: 'open', createdTurn: 5, expiresTurn: 5, bids: [bid], ...extra });
const negotiations = [negotiation(61), negotiation(62, { status: 'signed', createdTurn: 3, expiresTurn: 4 })];
const tenders = [tender(43), tender(44, { status: 'awarded', contractId: 9, createdTurn: 4 }), tender(45, { bids: [{ ...bid, status: 'declined' }] }), tender(46, { status: 'development' })];

test('spisak je poredan po roku, a čeka samo ono na šta igrač može odgovoriti', () => {
  const rows = buildProgressRows({ negotiations, tenders, timeline });
  assert.deepEqual(rows.map((row) => row.key), ['tender:43', 'tender:45', 'negotiation:61', 'tender:46', 'tender:44', 'negotiation:62']);
  assert.equal(countAwaiting(rows), 2, 'tender bez ponude, razvoj i završeni ne čekaju igrača');
  assert.deepEqual(rows.slice(0, 4).map((row) => row.deadline), [5, 5, 6, null]);
  assert.equal(rows[0].value, 500);
});

test('adresa bira vrstu, odjeljak i predmet, a stari parametri i dalje važe', () => {
  const rows = buildProgressRows({ negotiations, tenders, timeline });
  const at = (query) => {
    const { scope, visible, selected } = resolveProgress(rows, new URLSearchParams(query));
    return [scope, visible.map((row) => row.id), selected?.key ?? null];
  };
  assert.deepEqual(at('tab=negotiations'), ['active', [61], 'negotiation:61']);
  assert.deepEqual(at('tab=tenders&tenderScope=closed'), ['closed', [44], 'tender:44']);
  assert.deepEqual(at('tab=negotiations&negotiationScope=closed'), ['closed', [62], 'negotiation:62']);
  assert.deepEqual(at('tab=progress&tender=44'), ['closed', [44, 62], 'tender:44'], 'predmet nosi svoj odjeljak');
  assert.deepEqual(at('tab=negotiations&tender=44'), ['active', [61], 'negotiation:61'], 'predmet druge vrste se ne bira');
  const next = withProgress(new URLSearchParams('state=1&tab=tenders&tenderScope=closed&tender=44'), { row: rows[2] });
  assert.equal(next.toString(), 'state=1&tab=tenders&negotiation=61');
});

async function open(t, path) {
  const previous = globalThis.fetch;
  const posts = [];
  const list = tenders.map((entry) => ({ ...entry }));
  const record = { id: 9, name: 'Partija', mode: 'gm', states: [buyer], players: [{ id: 1, name: 'Ana' }], armies: [army], turnNumber: 5, currentYear: 1950, currentMonth: 4 };
  globalThis.fetch = async (url, options = {}) => {
    const { pathname } = new URL(url);
    let data = [];
    if (options.method === 'POST') {
      posts.push(pathname.slice(4));
      if (pathname.endsWith('/cancel')) data = Object.assign(list[0], { status: 'cancelled' });
      else list.push(data = tender(50, { category: 'aircraft' }));
    } else if (pathname.endsWith('/market/offers')) data = { timeline, buyers: [buyer], companies: [], buyer: { ...buyer, budget: 1500 }, offers: [] };
    else if (pathname.endsWith('/market/overview')) data = { timeline, withdrawn: [] };
    else if (pathname.endsWith('/tenders')) data = list.map((entry) => ({ ...entry }));
    else if (pathname.endsWith('/negotiations')) data = negotiations;
    else if (pathname.endsWith('/simulations/9')) data = record;
    else if (pathname.endsWith('/status')) data = { players: record.players, proposals: [] };
    return new Response(JSON.stringify({ data }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 9 },
    h(ConfirmProvider, null, h(Routes, null, h(Route, { path: '/simulations/:simulationId/market', element: h(Market) })))), { path });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = previous;
  });
  return Object.assign(view, { posts });
}
const cardLabels = (container) => container.querySelector('[role="tablist"]').querySelectorAll('[role="tab"]').map((tab) => tab.textContent);
const rowWith = (container, text) => container.querySelector('.ks-progress-table').querySelector('tbody').querySelectorAll('tr').find((row) => row.textContent.includes(text));
const query = (view) => new URLSearchParams(view.location.search);

test('kartica „U toku“ zamjenjuje Pregovore i Tendere, a red desno otvara detalj', async (t) => {
  const view = await open(t, '/simulations/9/market?state=1&tab=negotiations&negotiation=61');
  const { container } = view;
  assert.deepEqual(cardLabels(container), ['Ponude0', 'U toku2', 'Pregled', 'Statistika', 'Arhiva0']);
  assert.ok(!document.body.querySelector('[role="dialog"]'), 'pregovor je na ekranu, ne u prozoru');
  const detail = () => container.querySelector('.ks-progress-detail');
  assert.match(detail().textContent, /Model 61Zavod · Republika traži 12 kom.*Potpiši ovu varijantu/);
  await click(findButton(container.querySelector('.ks-progress-head'), 'Sve'));
  await click(rowWith(container, '#46'));
  assert.match(detail().textContent, /Tender #46.*Kompanija razvija model/);
  assert.equal(query(view).get('tender'), '46');
  await click(findButton(container.querySelector('.ks-progress-head'), 'Završeni'));
  assert.ok(rowWith(container, '#44') && rowWith(container, '#62'), 'završeni predmeti ostaju dostupni');
});

test('raspisivanje i otkaz tendera ostaju na spisku, sa izabranim tenderom', async (t) => {
  const view = await open(t, '/simulations/9/market?state=1&tab=negotiations');
  const { container, posts } = view;
  await click(findButton(container, 'Raspiši tender'));
  const form = container.querySelector('[id="market-tender-form"]').querySelector('form');
  await React.act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  assert.equal(posts[0], '/simulations/9/tenders');
  assert.deepEqual([query(view).get('tab'), query(view).get('tender')], ['progress', '50'], 'novi tender se vidi i kad je bio filter pregovora');
  await click(rowWith(container, '#43'));
  await click(findButton(container, 'Otkaži tender'));
  await click(findButton(document.body.querySelector('[role="dialog"], [role="alertdialog"]'), 'Otkaži tender'));
  assert.ok(posts.some((path) => path.endsWith('/tenders/43/cancel')));
  assert.match(container.querySelector('.ks-progress-detail').textContent, /Tender #43.*Otkazan/);
  const closed = findButton(container.querySelector('.ks-progress-head'), 'Završeni');
  assert.equal(closed.getAttribute('aria-pressed'), 'true');
});

test('statistika tržišta bira pokazatelj padajućim izborom', async () => {
  const Panel = load('components/statistics/StatisticsMetricPanel.jsx').default;
  const metrics = [{ key: 'a', label: 'Porudžbine', format: String }, { key: 'b', label: 'Zaliha', format: String }];
  const view = await mount(h(Panel, { title: 'Tržište', metrics, items: [], turns: [], nameLabel: 'Kategorija', emptyText: 'Prazno', metricSelect: true }));
  assert.deepEqual(view.container.querySelector('.stats-metric-select').querySelectorAll('option').map((entry) => entry.textContent), ['Porudžbine', 'Zaliha']);
  assert.ok(!view.container.querySelector('.stats-segmented.is-wrapping'));
  await view.unmount();
});
