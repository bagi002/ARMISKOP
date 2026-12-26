import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { balanceShares, describeShareLimit, shareLimits } from '../../../frontend/src/utils/shareBalanceUi.js';
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');

// REQ-SW-1419: raspodjela je uvijek tačno 100%.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const h = React.createElement;
const sum = (shares) => Object.values(shares).reduce((total, value) => total + Number(value), 0);
const BASE = { military: 40, education: 20, industry: 15, infrastructure: 15, foreign: 10 };

test('jedna kasa gore, ostale ravnomjerno dole, i obrnuto', () => {
  assert.deepEqual(balanceShares({ base: BASE, key: 'military', target: 48 }).shares, { military: 48, education: 18, industry: 13, infrastructure: 13, foreign: 8 });
  assert.deepEqual(balanceShares({ base: BASE, key: 'military', target: 32 }).shares, { military: 32, education: 22, industry: 17, infrastructure: 17, foreign: 12 });
});

test('zbir je tačno 100 u cijelim procentima za svaku vrijednost, a kretanje je ravnomjerno', () => {
  let previous = null;
  for (let target = 0; target <= 100; target += 1) {
    const { shares, value } = balanceShares({ base: BASE, key: 'education', target });
    assert.equal(sum(shares), 100, `zbir na ${target}%`);
    assert.equal(value, target);
    assert.ok(Object.values(shares).every((share) => Number.isInteger(share) && share >= 0));
    if (previous) Object.keys(BASE).filter((key) => key !== 'education').forEach((key) => assert.ok(shares[key] <= previous[key], `${key} ne smije rasti`));
    previous = shares;
  }
  assert.deepEqual(balanceShares({ base: BASE, key: 'education', target: 20 }).shares, BASE, 'polazna vrijednost vraća polaznu raspodjelu');
});

test('minimum i zaključane kase ne daju, a klizač stane i kaže zašto', () => {
  const options = { base: BASE, key: 'industry', minimums: { military: 38, foreign: 10, industry: 5 }, locked: new Set(['education']) };
  assert.deepEqual(shareLimits(options), { min: 5, max: 32 });
  const up = balanceShares({ ...options, target: 90 });
  assert.deepEqual(up.shares, { military: 38, education: 20, industry: 32, infrastructure: 0, foreign: 10 });
  assert.equal(up.isLimited, true);
  assert.match(describeShareLimit({ label: 'Industrija', target: 90, min: 5, max: 32 }), /najviše 32%: ostale kase su zaključane ili su na svom minimumu/);
  const down = balanceShares({ ...options, target: 0 });
  assert.equal(down.value, 5);
  assert.equal(down.shares.education, 20, 'zaključana kasa ni ne prima');
  assert.match(describeShareLimit({ label: 'Industrija', target: 0, min: 5, max: 32, minimum: 5 }), /ispod minimuma od 5%/);
});

test('kad su sve ostale zaključane, kasa se ne može mijenjati', () => {
  const options = { base: BASE, key: 'foreign', locked: new Set(['military', 'education', 'industry', 'infrastructure']) };
  assert.deepEqual(shareLimits(options), { min: 10, max: 10 });
  assert.deepEqual(balanceShares({ ...options, target: 3 }).shares, BASE);
  assert.match(describeShareLimit({ label: 'Spoljne', target: 3, min: 10, max: 10, allLocked: true }), /Sve ostale kase su zaključane/);
});

test('kasa koja je već ispod minimuma ne daje dalje, a pomjeranjem se diže na minimum', () => {
  const minimums = { foreign: 25 };
  assert.equal(balanceShares({ base: BASE, key: 'military', target: 60, minimums }).shares.foreign, 10);
  assert.equal(balanceShares({ base: BASE, key: 'foreign', target: 11, minimums }).value, 25);
  assert.deepEqual(balanceShares({ base: BASE, key: 'foreign', target: 10, minimums }).shares, BASE);
});

test('vojske prvo troše neraspoređeni dio, a smanjenje se vraća u njega', () => {
  const base = { 1: 50, 2: 30 };
  const options = { base, key: '1', hasPool: true };
  assert.deepEqual(balanceShares({ ...options, target: 65 }).shares, { 1: 65, 2: 30 });
  assert.deepEqual(balanceShares({ ...options, target: 80 }).shares, { 1: 80, 2: 20 });
  assert.deepEqual(balanceShares({ ...options, target: 10 }).shares, { 1: 10, 2: 30 });
  assert.deepEqual(balanceShares({ ...options, target: 50 }).shares, base);
  assert.deepEqual(shareLimits({ base: { 1: 40 }, key: '1', hasPool: true }), { min: 0, max: 100 }, 'jedina vojska');
});

test('decimalni koraci u editoru mapa ostaju bez greške zaokruživanja', () => {
  const { shares } = balanceShares({ base: { a: 33.34, b: 33.33, c: 33.33 }, key: 'a', target: 50.05, step: 0.01 });
  assert.equal(Math.round(sum(shares) * 100), 10000);
  assert.equal(shares.a, 50.05);
});

const categories = [['military', 'Vojska', 60, 250, 100, 0], ['education', 'Obrazovanje', 20, 90, 0, 0], ['foreign', 'Spoljne obaveze', 20, 150, 190, 10]]
  .map(([key, label, share, balance, mandatory, minimumShare]) => ({ key, label, share, balance, mandatory, minimumShare }));

async function openMoney(t) {
  const useBudgetDeskDraft = load('hooks/useBudgetDeskDraft.js').default;
  const StateMoneyDesk = load('components/state/economy/StateMoneyDesk.jsx').default;
  const budgets = { enabled: true, total: 490, expectedIncome: 1000, categories };
  const record = { budgets, state: { id: 3 }, obligations: { items: [], total: 0 }, expectedIncome: { items: [], total: 1000 }, years: { income: [], expense: [] }, expenses: { last: { hasData: false } } };
  const Desk = () => {
    const draft = useBudgetDeskDraft({ budgets, simulationId: 1, stateId: 3, canEdit: true, onChanged: () => {} });
    return h(StateMoneyDesk, { record, settlement: { budget: 490, inflow: 1000, outflow: 0, after: 1490 }, draft, views: [], simulationId: 1, stateId: 3,
      isConfederation: true, canEdit: true, showsPot: false, onChanged() {}, onOpenView() {}, onOpenLedger() {} });
  };
  const view = await mount(h(Desk), { path: '/simulations/1/states/3?tab=economy' });
  t.after(() => view.unmount());
  const { container } = view;
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  const set = async (name, value) => React.act(async () => {
    const input = field(name);
    input.type = name.startsWith('Klizač') ? 'range' : 'number';
    const previous = input.value;
    input.value = String(value);
    input._valueTracker?.setValue(previous);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const drafts = () => ['Vojska', 'Obrazovanje', 'Spoljne obaveze'].map((label) => Number(field(`Nacrt za ${label}`).value));
  return { container, field, set, drafts };
}

test('Novac: klizač i broj daju isto, priliv se mijenja odmah, a brava i minimum važe', async (t) => {
  const { container, field, set, drafts } = await openMoney(t);
  await set('Klizač za Vojska', 70);
  assert.deepEqual(drafts(), [70, 15, 15]);
  assert.match(container.querySelector('.ks-pot-cards').textContent, /Poslije obračuna850 EUR/);
  await set('Klizač za Vojska', 60);
  assert.deepEqual(drafts(), [60, 20, 20], 'gore pa nazad vraća početno');
  await set('Nacrt za Vojska', 70);
  assert.deepEqual(drafts(), [70, 15, 15]);
  await click(field('Zaključaj Obrazovanje'));
  assert.equal(field('Zaključaj Obrazovanje').getAttribute('aria-pressed'), 'true');
  await set('Klizač za Vojska', 95);
  assert.deepEqual(drafts(), [75, 15, 10]);
  assert.match(container.textContent, /Vojska može najviše 75%/);
  await click(findButton(container, 'Poništi nacrt'));
  assert.deepEqual(drafts(), [60, 20, 20]);
});
