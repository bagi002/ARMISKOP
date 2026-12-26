import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { requireFrontend } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1193 (Issue #566): prečice ka knjizi prihoda i rashoda; vrsta knjige živi samo u URL-u.
const fromFrontend = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const StateEconomyTab = loadFrontendModule(fromFrontend('components/state/StateEconomyTab.jsx')).default;
const { useNavigate } = requireFrontend('react-router-dom');

const ledger = (year, extra = {}) => ({
  year, total: 0, hasData: false, isInProgress: false, turnCount: 4, turnsInYear: 4, firstTurn: 1, lastTurn: 4, groups: [], turns: [], ...extra
});
const RECORD = {
  state: { id: 3, budget: 1000 },
  incomeForecast: { total: 40, items: [] },
  obligations: { total: 20, items: [] },
  expenses: { last: { hasData: false, entries: [], items: [] } },
  debts: { owedSummary: { remainingAmount: 0, installmentPerTurn: 0, activeCount: 0 } },
  budgets: {},
  un: { isMember: false, paid: { tax: 0, fine: 0, manual: 0, imfRepaid: 0 } },
  years: { income: [ledger(1961), ledger(1960)], expense: [ledger(1961), ledger(1960)] }
};

async function openEconomy(t, search = '?tab=economy') {
  let navigate;
  const Page = () => {
    navigate = useNavigate();
    return React.createElement(StateEconomyTab, { simulationId: '4', stateId: '3', finances: { record: RECORD, error: '', reload() {} } });
  };
  const scrolled = [];
  const prototype = Object.getPrototypeOf(document.createElement('div'));
  const original = prototype.scrollIntoView;
  prototype.scrollIntoView = function scrollIntoView() { scrolled.push(this.getAttribute('aria-label')); };
  const view = await mount(React.createElement(Page), { path: `/simulations/4/states/3${search}` });
  t.after(async () => {
    prototype.scrollIntoView = original;
    await view.unmount();
  });
  const button = (text, index = 0) => view.container.querySelectorAll('button').filter((node) => node.textContent.startsWith(text))[index];
  return {
    scrolled,
    button,
    go: (to) => React.act(async () => navigate(to)),
    param: (name) => new URLSearchParams(view.location.search).get(name),
    kind: () => button('Prihodi').getAttribute('aria-pressed') === 'true' ? 'income' : 'expense',
    focused: () => document.activeElement.getAttribute('aria-label')
  };
}

test('obje prečice pokazatelja svaki put otvaraju pravu knjigu i fokusiraju je', async (t) => {
  const page = await openEconomy(t);
  assert.deepEqual(page.scrolled, [], 'sam ulazak u Ekonomiju ne pomjera ekran');

  await click(page.button('Knjiga prihoda'));
  assert.deepEqual([page.kind(), page.param('ledger'), page.focused()], ['income', 'income', 'Knjiga prihoda']);
  await click(page.button('Knjiga prihoda'));
  assert.deepEqual([page.scrolled.length, page.focused()], [2, 'Knjiga prihoda'], 'ista adresa ponovo dovodi do knjige');

  await click(page.button('Rashodi'));
  assert.deepEqual([page.kind(), page.param('ledger'), page.scrolled.length], ['expense', 'expense', 2], 'ručna promjena ide u adresu');
  await click(page.button('Knjiga prihoda'));
  assert.deepEqual([page.kind(), page.param('ledger'), page.focused()], ['income', 'income', 'Knjiga prihoda']);

  await click(page.button('Knjiga rashoda'));
  assert.deepEqual([page.kind(), page.param('ledger'), page.focused()], ['expense', 'expense', 'Knjiga rashoda']);
});

test('prečica iz druge teme otvara Tok novca, a kasniji povratak na temu ne otima fokus', async (t) => {
  const page = await openEconomy(t, '?tab=economy&view=obligations');
  await click(page.button('Knjiga rashoda'));
  assert.deepEqual([page.param('view'), page.param('ledger'), page.focused()], [null, 'expense', 'Knjiga rashoda']);
  await click(page.button('Obaveze'));
  const before = page.scrolled.length;
  await click(page.button('Tok novca'));
  assert.equal(page.scrolled.length, before);
  assert.notEqual(page.focused(), 'Knjiga rashoda');
});

test('povratak u istoriji i prečice u panelima toka prate istu adresu', async (t) => {
  const page = await openEconomy(t, '?tab=economy&view=income');
  assert.equal(page.kind(), 'income', 'stari link otvara svoju knjigu');
  await page.go('?tab=economy&ledger=expense');
  assert.equal(page.kind(), 'expense');
  await page.go(-1);
  assert.equal(page.kind(), 'income');
  await click(page.button('Knjiga rashoda', 1));
  assert.deepEqual([page.kind(), page.param('ledger'), page.focused()], ['expense', 'expense', 'Knjiga rashoda']);
});
