import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { click, findButton, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1427 (Issue #1014): Obaveze razdvajaju plaćanje u sljedećem obračunu od kasnijih rata i potraživanja.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { buildStateDuties, filterDuties, groupDuties } = load('utils/stateDutiesUi.js');
const { resolveDeskSettlement } = load('utils/stateSettlementDeskUi.js');
const Economy = load('components/state/StateEconomyTab.jsx').default;

const loan = (id, kind, fields = {}) => ({ id, kind, status: 'active', lenderName: 'MMF (UN)', counterpartName: `Država ${id}`, principalAmount: 1000, interestPercent: 5,
  installmentAmount: 90, nextInstallment: 90, remainingAmount: 900, installmentCount: 12, paidInstallments: 2, remainingInstallments: 10, ...fields });
const summary = { activeCount: 1, remainingAmount: 900, installmentPerTurn: 90 };
// Reparacije: rate 100 + 60, a popust vlade ih u obračunu smanjuje na 120.
const items = [
  { key: 'imf_loan_repayment', label: 'Rate MMF', amount: 90 }, { key: 'war_reparations', label: 'Reparacije', amount: 120 },
  { key: 'army_upkeep', label: 'Održavanje naoružanja', amount: 40 }, { key: 'weapon_procurement', label: 'Nabavka', amount: 75 },
  { key: 'un_tax', label: 'UN taksa', amount: 12, isEstimate: true }
];
const record = {
  state: { id: 3, name: 'Republika', budget: 400 }, simulation: { turnNumber: 9, currentYear: 1960, currentMonth: 3 },
  budgets: { enabled: false, categories: [] },
  debts: { owedSummary: summary, receivableSummary: summary, imf: [loan(1, 'imf')], creditsTaken: [loan(2, 'state_credit', { status: 'paid', nextInstallment: 0 })],
    reparationsOwed: [loan(4, 'reparation', { nextInstallment: 100 }), loan(5, 'reparation', { nextInstallment: 60 })], creditsGiven: [loan(3, 'state_credit')], reparationsReceived: [] },
  obligations: { items, total: 337 }, incomeForecast: { items: [], total: 1000 },
  ministerForecast: { total: 33, items: [{ key: 'military', label: 'Vojska', amount: 33 }] },
  armyUpkeep: null, un: { isMember: false, paid: { tax: 0, fine: 0, manual: 0, imfRepaid: 0 } }, expenses: { last: { hasData: false } }, years: { income: [], expense: [] }
};
const contracts = [{ id: 5, status: 'active', armyId: 8, armyName: 'Prva', companyName: 'Zastava', productName: 'Tenk', quantity: 4, totalValue: 215, paidTotal: 0,
  installments: [{ seq: 1, dueTurn: 8, amount: 5, status: 'due' }, { seq: 2, dueTurn: 10, amount: 70, status: 'due' }, { seq: 4, dueTurn: 15, amount: 200, status: 'due' }, { seq: 3, dueTurn: 11, amount: 140, status: 'due' }] }];

test('zbir prvog dijela jednak je dospjelim plaćanjima u Novcu, i prije nego što ugovori stignu', () => {
  const { outflow } = resolveDeskSettlement(record);
  assert.equal(outflow, 370);
  for (const list of [contracts, null]) {
    const duties = buildStateDuties(record, list);
    assert.equal(groupDuties(duties, duties)[0].total, outflow);
  }
  const duties = buildStateDuties(record, contracts);
  assert.deepEqual(duties.filter(({ kindLabel, id }) => id.startsWith('reparation') && kindLabel).map(({ amount }) => amount), [75, 45], 'popust na reparacije dijele sve rate');
});

test('kasnije rate su po potezu, potraživanja su posebno, a završeni dugovi na dnu', () => {
  const duties = buildStateDuties(record, contracts);
  const groups = groupDuties(duties, duties);
  assert.deepEqual(groups.map(({ key, total }) => [key, total]), [['now', 370], ['later', 340], ['incoming', 90], ['closed', null]]);
  assert.deepEqual(duties.filter(({ group }) => group === 'later').map(({ dueTurn }) => dueTurn), [11, 15]);
  assert.equal(duties.at(-1).id, 'state_credit-2');
  const rows = filterDuties(duties, 'contracts');
  assert.deepEqual(groupDuties(duties, rows).map(({ key, total, fullTotal }) => [key, total, fullTotal]), [['now', 75, 370], ['later', 340, null]]);
});

test('spisak na ekranu ima dijelove sa zbirom, a filter vrste radi u svakom', async (t) => {
  const beforeFetch = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify({ data: new URL(url).pathname.endsWith('/contracts') ? contracts : null }));
  const view = await mount(React.createElement(Economy, { desk: true, simulationId: 4, stateId: 3, state: record.state, simulation: record.simulation, finances: { record, reload() {}, updateBudgets() {} } }),
    { path: '/simulations/4/states/3?tab=economy&view=obligations' });
  t.after(async () => { await view.unmount(); globalThis.fetch = beforeFetch; });
  const heads = () => [...view.container.querySelectorAll('.ui-table-group')].map((row) => row.textContent);
  assert.match(view.container.querySelector('.ks-registry').textContent, /^Obaveze/);
  assert.deepEqual(heads(), ['Plaća se u sljedećem obračunu≈ −370 EUR', 'Kasnije−340 EUR', 'Nama stiže u sljedećem obračunu+90 EUR', 'Završeno']);
  await click(findButton(view.container, 'Rate ugovora'));
  assert.deepEqual(heads(), ['Plaća se u sljedećem obračunuod ukupno 370 EUR−75 EUR', 'Kasnije−340 EUR']);
});
