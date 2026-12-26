import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount, requireFrontend } = await import('../helpers/frontendDomHarness.js');

const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const Economy = load('components/state/StateEconomyTab.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { describeBudgetDraft, describePotTransfer } = load('utils/stateBudgetDeskUi.js');
const { applyMinimumShares } = await import('../../../shared/economy/stateBudgetMinimumPolicy.js');
const { Link } = requireFrontend('react-router-dom');
const h = React.createElement;
const republic = { id: 3, name: 'Republika', playerId: 1, confederationId: 6 };
const federation = { id: 6, name: 'Konfederacija', playerId: 2, isConfederation: true };
const simulation = { id: 4, name: 'Partija', mode: 'multiplayer', currentYear: 1960, currentMonth: 3, turnNumber: 9,
  states: [republic, federation], players: [{ id: 1, name: 'Mira' }, { id: 2, name: 'Dara' }] };
const categories = [
  ['military', 'Vojska', 35, 250, 100, 0],
  ['education', 'Obrazovanje', 15, 150, 0, 0],
  ['industry', 'Industrija', 20, 300, 0, 0],
  ['infrastructure', 'Infrastruktura', 15, 150, 0, 0],
  ['foreign', 'Spoljne obaveze', 15, 150, 190, 10]
].map(([key, label, share, balance, mandatory, minimumShare]) => ({ key, label, share, balance, mandatory, minimumShare }));
const initial = { enabled: true, total: 1000, expectedIncome: 400, categories };
const entries = [{ key: 'imf_loan_repayment', label: 'Rate MMF', amount: 330, previousAmount: 160, percent: 100, change: 170 }];
const book = { year: 1960, total: 330, previousTotal: 160, turnCount: 3, turnsInYear: 12, firstTurn: 7, lastTurn: 9, hasData: true,
  isInProgress: true, estimated: { imf_loan_repayment: 190 }, groups: [{ key: 'debt', label: 'Otplata', amount: 330, percent: 100, items: entries }] };
const summary = { activeCount: 0, remainingAmount: 0, installmentPerTurn: 0 };
const debts = { owedSummary: summary, receivableSummary: summary, imf: [], creditsTaken: [], reparationsOwed: [], creditsGiven: [], reparationsReceived: [] };

async function workflow(t, { state = republic, player = 1, query = 'view=budgets' } = {}) {
  const beforeFetch = globalThis.fetch;
  const calls = [];
  const advances = [];
  let rejectNextShare = false;
  let rejectNextTransfer = false;
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    const method = options.method ?? 'GET';
    const data = path.endsWith('/multiplayer/status') ? { players: simulation.players, proposals: [], turnNumber: 9 }
      : path.endsWith('/simulations/4') ? simulation : null;
    if (method !== 'POST') return new Response(JSON.stringify({ data }));
    const payload = JSON.parse(options.body);
    calls.push({ path, payload });
    if (path.endsWith('/budget-shares') && rejectNextShare) {
      rejectNextShare = false;
      return new Response(JSON.stringify({ message: 'Raspodjela je u međuvremenu promijenjena.' }), { status: 409 });
    }
    if (path.endsWith('/transfer') && rejectNextTransfer) {
      rejectNextTransfer = false;
      return new Response(JSON.stringify({ message: 'Kasa trenutno nema dovoljno.' }), { status: 409 });
    }
    const budgets = {
      ...initial,
      categories: categories.map((pot) => ({ ...pot, share: payload.shares?.[pot.key] ?? pot.share,
        balance: pot.balance + (pot.key === payload.to ? payload.amount : pot.key === payload.from ? -payload.amount : 0) }))
    };
    return new Response(JSON.stringify({ data: { budgets } }));
  };
  localStorage.setItem('armiskop.multiplayer.seat.4', String(player));
  const Page = () => {
    const [budgets, setBudgets] = React.useState(initial);
    const record = { state: { ...state, budget: budgets.total }, simulation, budgets, debts, years: { income: [book], expense: [book] } };
    return h(React.Fragment, null, h(Link, { to: '/simulations/4/map' }, 'Napusti ekonomiju'),
      h(Economy, { simulationId: 4, stateId: state.id, state: record.state, simulation,
        finances: { record, reload() {}, updateBudgets(next) { advances.push(next); setBudgets(next); } } }));
  };
  const view = await mount(h(MultiplayerProvider, { simulationId: 4 }, h(Page)),
    { path: `/simulations/4/states/${state.id}?tab=economy&${query}` });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = beforeFetch;
    localStorage.removeItem('armiskop.multiplayer.seat.4');
  });
  return {
    ...view,
    params: () => new URLSearchParams(view.location.search),
    currentPath: () => view.location.pathname,
    calls, advances,
    rejectShare() { rejectNextShare = true; },
    rejectTransfer() { rejectNextTransfer = true; }
  };
}

async function setNumber(input, value) {
  assert.ok(input);
  await React.act(async () => {
    input.type = 'number';
    const previous = input.value;
    input.value = value;
    input._valueTracker?.setValue(previous);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function submit(form) {
  await React.act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
}
const button = (container, label) => {
  const element = findButton(container, label);
  assert.ok(element, label);
  return element;
};

test('nacrt računa iste minimume, a transfer čuva zbir kasa', () => {
  const draft = { military: '50', education: '15', industry: '20', infrastructure: '15', foreign: '0' };
  const preview = describeBudgetDraft(initial, draft);
  const corrected = applyMinimumShares(draft, Object.fromEntries(categories.map((row) => [row.key, row.minimumShare])));
  assert.deepEqual(preview.rows.map(({ applied }) => applied), Object.values(corrected.shares));
  assert.equal(preview.valid, true);
  assert.equal(describeBudgetDraft(initial, { ...draft, foreign: '0.1' }).valid, false);
  const transfer = describePotTransfer(categories, 'industry', 'military', '61.04');
  assert.deepEqual([transfer.sourceAfter, transfer.targetAfter], [238.96, 311.04]);
  assert.equal(describePotTransfer(categories, 'industry', 'military', '301').valid, false);
});

test('nacrt preživi prelazak u Obaveze i odbijeno čuvanje, a izlazak se potvrđuje', async (t) => {
  const page = await workflow(t);
  const { container } = page;
  const input = (label) => container.querySelector(`input[aria-label="Nacrt za ${label}"]`);
  // Ostale kase se same poravnaju (REQ-SW-1419), pa posljednja upisana ostaje tačno kako je zadata.
  await setNumber(input('Industrija'), '15');
  await setNumber(input('Vojska'), '40');
  assert.match(container.textContent, /spreman je za čuvanje/);
  await click(button(container, 'Obaveze'));
  assert.equal(input('Vojska'), null);
  await click(findButton(container, 'Novac'));
  assert.equal(input('Vojska').value, '40');
  await click(button(container, 'Napusti ekonomiju'));
  assert.ok(document.querySelector('[role="dialog"]'));
  await click(button(document.body, 'Nastavi uređivanje'));
  assert.equal(page.params().get('view'), null);
  assert.equal(input('Vojska').value, '40');

  page.rejectShare();
  await click(button(container, 'Sačuvaj raspodjelu'));
  assert.match(container.textContent, /međuvremenu promijenjena/);
  assert.equal(input('Vojska').value, '40');
  await click(button(container, 'Sačuvaj raspodjelu'));
  assert.match(container.textContent, /Raspodjela je sačuvana/);
  assert.equal(page.calls.length, 2);
  assert.equal(page.advances[0].categories[0].share, 40);
  await setNumber(input('Vojska'), '41');
  await click(button(container, 'Napusti ekonomiju'));
  await click(button(document.body, 'Napusti bez čuvanja'));
  assert.equal(page.currentPath(), '/simulations/4/map');
});

test('članica može čitati raspodjelu bez komandi za izmjenu', async (t) => {
  const member = await workflow(t, { state: federation });
  assert.match(member.container.textContent, /Raspodjelu i prenose može mijenjati vlasnik konfederacije/);
  assert.ok(!findButton(member.container, 'Prenesi između kasa'));
  assert.ok(!findButton(member.container, 'Prebaci novac između kasa'));
});

test('prenos između kasa se otvara odmah, bez biranja kase (#1110)', async (t) => {
  const owner = await workflow(t, { state: federation, player: 2, query: 'tab=economy' });
  await click(button(owner.container, 'Prebaci novac između kasa'));
  assert.match(document.querySelector('[role="dialog"]').textContent, /Prenos između kasa/);
});

test('vlasnik konfederacije može ponoviti odbijen prenos i potvrditi ga', async (t) => {
  const owner = await workflow(t, { state: federation, player: 2 });
  await click(button(owner.container, 'Prenesi između kasa'));
  const dialog = () => document.querySelector('[role="dialog"]');
  await setNumber(dialog().querySelector('input[type="number"]'), '301');
  assert.match(dialog().textContent, /najviše 250 EUR/);
  await click(button(dialog(), '50%'));
  assert.match(dialog().textContent, /Poslije prenosa.*250 EUR125 EUR.*300 EUR425 EUR/);
  owner.rejectTransfer();
  await submit(dialog().querySelector('form'));
  assert.match(dialog().textContent, /trenutno nema dovoljno/);
  assert.equal(dialog().querySelector('input[type="number"]').value, '125');
  await submit(dialog().querySelector('form'));
  assert.deepEqual(owner.calls.at(-1).payload, { from: 'military', to: 'industry', amount: 125 });
  assert.match(owner.container.textContent, /Preneseno 125 EUR/);
});

test('iz dosijea kredita povratak vraća vrstu, period i izabranu stavku Knjige', async (t) => {
  const page = await workflow(t, { query: 'view=ledger&ledger=expense&period=year-1960' });
  await click(button(page.container, 'Rate MMF'));
  assert.match(page.container.querySelector('.ks-ledger-detail').textContent, /Knjiženo140 EURProcjena190 EUR/);
  await click(button(page.container.querySelector('.ks-ledger-detail'), 'Dugovi i krediti'));
  assert.equal(page.params().get('view'), 'debts');
  await click(button(page.container, 'Nazad na stavku u Knjizi'));
  const params = page.params();
  assert.deepEqual([params.get('view'), params.get('ledger'), params.get('period'), params.get('entry')], ['ledger', 'expense', 'year-1960', 'imf_loan_repayment']);
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Knjiga rashoda');
});
