import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');

// Ekonomija na Komandnom stolu (REQ-SW-1387): Novac, Obaveze, Knjiga i Konfederacija (#889).
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const Economy = load('components/state/StateEconomyTab.jsx').default;
const { buildStateDuties, buildDutyFilters, filterDuties } = load('utils/stateDutiesUi.js');
const { describeBudgetDraft } = load('utils/stateBudgetDeskUi.js');
const { resolveDutyFilter, resolveEconomyView, resolveEconomyViews, resolveViewTarget } = load('utils/stateEconomyViewUi.js');
const h = React.createElement;

const summary = { activeCount: 1, remainingAmount: 900, installmentPerTurn: 90 };
const loan = (id, kind, extra) => ({ id, kind, status: 'active', principalAmount: 1000, interestPercent: 5, installmentCount: 12, paidInstallments: 2,
  remainingInstallments: 10, installmentAmount: 90, remainingAmount: 900, nextInstallment: 90, ...extra });
const closed = { status: 'repaid', remainingAmount: 0, remainingInstallments: 0, nextInstallment: 0 };
const debts = {
  owedSummary: summary, receivableSummary: summary,
  imf: [loan(1, 'imf', { lenderName: 'MMF (UN)', resolutionNumber: 7 })],
  creditsTaken: [loan(2, 'state_credit', { counterpartName: 'Srbija', ...closed })],
  reparationsOwed: [], creditsGiven: [loan(3, 'state_credit', { counterpartName: 'Grčka' })], reparationsReceived: []
};
const items = [
  { key: 'imf_loan_repayment', label: 'Rate MMF', amount: 90 },
  { key: 'army_upkeep', label: 'Održavanje naoružanja', amount: 40 },
  { key: 'weapon_procurement', label: 'Nabavka', amount: 70 },
  { key: 'un_tax', label: 'UN taksa', amount: 12, isEstimate: true }
];
const contracts = [{ id: 5, status: 'active', armyId: 8, armyName: 'Prva', companyName: 'Zastava', productName: 'Tenk', quantity: 4, totalValue: 210, paidTotal: 0,
  installments: [{ seq: 1, dueTurn: 9, amount: 70, status: 'due' }, { seq: 2, dueTurn: 12, amount: 140, status: 'due' }, { seq: 0, dueTurn: 8, amount: 5, status: 'paid' }] }];
const categories = [['military', 'Vojska', 60, 250, 100, 0], ['foreign', 'Spoljne obaveze', 40, 150, 190, 10]]
  .map(([key, label, share, balance, mandatory, minimumShare]) => ({ key, label, share, balance, mandatory, minimumShare }));
const record = {
  state: { id: 3, name: 'Republika', budget: 400 }, simulation: { turnNumber: 9, currentYear: 1960, currentMonth: 3 },
  budgets: { enabled: true, total: 400, expectedIncome: 1000, categories }, debts,
  obligations: { items, total: 212 }, expectedIncome: { items: [], total: 1000 },
  armyUpkeep: null, un: { isMember: false, paid: { tax: 30, fine: 0, manual: 0, imfRepaid: 0 } }, expenses: { last: { hasData: false } }, years: { income: [], expense: [] }
};

async function economy(t, query, extra = {}) {
  const beforeFetch = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify({ data: new URL(url).pathname.endsWith('/contracts') ? contracts : null }));
  const finances = { record, reload() {}, updateBudgets() {}, ...extra };
  const view = await mount(h(Economy, { desk: true, simulationId: 4, stateId: 3, state: record.state, simulation: record.simulation, finances }),
    { path: `/simulations/4/states/3?tab=economy&${query}` });
  t.after(async () => { await view.unmount(); globalThis.fetch = beforeFetch; });
  return { ...view, tab: () => view.container.querySelector('[role="tab"][aria-selected="true"]').textContent,
    params: () => new URLSearchParams(view.location.search) };
}

test('stare vrijednosti adrese vode na nove kartice, a članica KF vidi samo Novac i Knjigu', () => {
  const desk = { desk: true };
  assert.deepEqual(resolveEconomyViews(true, desk).map(({ label }) => label), ['Novac', 'Obaveze', 'Knjiga', 'Konfederacija']);
  const targets = { overview: 'flow', flow: 'flow', budgets: 'flow', debts: 'obligations', loans: 'obligations', obligations: 'obligations', upkeep: 'obligations',
    un: 'obligations', ledger: 'ledger', income: 'ledger', expense: 'ledger', contributions: 'confederation', nepoznato: 'flow' };
  for (const [value, key] of Object.entries(targets)) assert.equal(resolveEconomyView(value, true, desk), key, value);
  assert.equal(resolveEconomyView('budgets', false, { ...desk, ledgerParam: 'expense' }), 'flow', 'povratak iz Knjige ne skreće s raspodjele');
  assert.deepEqual(['debts', 'loans', 'upkeep', 'un', 'obligations', null].map(resolveDutyFilter), ['debts', 'debts', 'upkeep', 'un', 'all', 'all']);
  const member = { desk: true, memberReadOnly: true };
  assert.deepEqual(resolveEconomyViews(true, member).map(({ key }) => key), ['flow', 'ledger']);
  assert.equal(resolveEconomyView('debts', true, member), 'flow');
  assert.equal(resolveViewTarget('debts', resolveEconomyViews(true, member)), null);
});

test('spisak obaveza je po roku, bez duplog brojanja dugova i rata', () => {
  const duties = buildStateDuties(record, contracts);
  assert.deepEqual(duties.map(({ id }) => id), ['imf-1', 'ugovor-5-1', 'army_upkeep', 'un_tax', 'ugovor-5-2', 'state_credit-3', 'state_credit-2']);
  assert.deepEqual(buildDutyFilters(duties).map(({ key, count }) => [key, count]), [['all', 7], ['debts', 3], ['contracts', 2], ['upkeep', 1], ['un', 1], ['other', 0]]);
  assert.deepEqual(filterDuties(duties, 'un').map(({ amount }) => amount), [12]);
  assert.ok(buildStateDuties(record).some(({ id }) => id === 'weapon_procurement'), 'zbirna rata ostaje dok ugovori nisu učitani');
});

test('učinak upisanog procenta vidi se i kad zbir nije 100%, a čuva se tek na 100%', () => {
  const preview = describeBudgetDraft(record.budgets, { military: '70', foreign: '40' });
  const [military] = preview.rows;
  assert.equal(preview.valid, false);
  assert.deepEqual([military.currentAfter, military.previewIncome, military.previewAfter, military.draftIncome], [750, 700, 850, null]);
});

test('stara adresa raspodjele otvara kasu u Novcu, a stavka obračuna mijenja desni detalj', async (t) => {
  const { container, tab } = await economy(t, 'view=budgets');
  assert.match(tab(), /^Novac/);
  const cards = container.querySelector('.ks-pot-cards');
  for (const label of ['u kasi', 'Promjena', 'Poslije obračuna', 'Udio u prilivu']) assert.ok(cards.textContent.includes(label), label);
  const detail = container.querySelector('.ks-budget-pot-detail').textContent;
  for (const label of ['Važi sada', 'Ako sačuvaš', 'Dospjele obaveze', 'Obavezni minimum']) assert.ok(detail.includes(label), label);
  assert.ok(findButton(container, 'Prenesi između kasa'));
  await click(findButton(container, 'Održavanje naoružanja'));
  assert.match(container.querySelector('.ks-economy-detail').textContent, /Dospjelo plaćanje.*40 EUR/);
  await click(findButton(container.querySelector('.ks-economy-detail'), 'Obaveze'));
  assert.equal(tab(), 'Obaveze');
  assert.match(container.querySelector('.ks-dossier').textContent, /Održavanje naoružanja.*40 EUR/);
});

test('dosije duga ima uslove i prijevremenu otplatu, a izbor i filter ostaju u adresi', async (t) => {
  const { container, params, tab } = await economy(t, 'view=loans');
  assert.equal(tab(), 'Obaveze');
  assert.match(container.querySelector('.ks-duty-summary').textContent, /Naš dug \(1 aktivnih\)900 EUR.*Nama stiže po potezu90 EUR/);
  const dossier = () => container.querySelector('.ks-dossier').textContent;
  assert.match(dossier(), /MMF \(UN\).*900 EUR.*Rata po potezu90 EUR.*Otplaćeno rata2\/12 \(još 10\).*Glavnica1\.000 EUR.*Kamata5.*Rezolucija UN7/);
  assert.ok(findButton(container, 'Prijevremena otplata'));
  await click(findButton(container, 'Rate ugovora'));
  assert.equal(params().get('view'), 'contracts');
  assert.match(dossier(), /Tenk.*Zastava.*70 EUR/);
  await click(findButton(container, 'UN'));
  assert.match(dossier(), /UN taksa/);
});
