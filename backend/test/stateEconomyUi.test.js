import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEconomyView, resolveEconomyViews, resolveLedgerKind } from '../../frontend/src/utils/stateEconomyViewUi.js';
import { buildEconomyKpis, buildYearChartRows, describeShareChanges, resolveShortage } from '../../frontend/src/utils/stateMoneyFlowUi.js';

// Ekonomija "Moje drzave": cetiri teme, stari linkovi, pokazatelji, manjak, grafik po godinama, izmjene procenata (REQ-SW-623).
const LEDGER = (year, total, extra = {}) => ({ year, total, hasData: true, isInProgress: false, turnCount: 12, turnsInYear: 12, firstTurn: 1, lastTurn: 12, ...extra });
const RECORD = {
  state: { budget: 100 },
  incomeForecast: { total: 40, items: [] },
  obligations: { total: 200, items: [] },
  debts: { owedSummary: { remainingAmount: 500, installmentPerTurn: 25, activeCount: 2 } },
  years: {
    income: [LEDGER(1961, 300, { isInProgress: true }), LEDGER(1960, 600)],
    expense: [LEDGER(1961, 400, { isInProgress: true }), LEDGER(1960, 200)]
  }
};

test('teme: cetiri (+ Konfederacija), stari ?view= vodi na novu temu, knjiga po vrsti', () => {
  assert.deepEqual(resolveEconomyViews(false).map((view) => view.key), ['flow', 'budgets', 'debts', 'obligations']);
  assert.deepEqual(resolveEconomyViews(true).map((view) => view.key).at(-1), 'confederation');
  assert.deepEqual(['overview', 'income', 'expense', 'loans', 'upkeep', 'un', 'budgets', 'x', null].map((value) => resolveEconomyView(value)),
    ['flow', 'flow', 'flow', 'debts', 'obligations', 'obligations', 'budgets', 'flow', 'flow']);
  assert.equal(resolveEconomyView('contributions', false), 'flow', 'samo konfederacija ima Konfederaciju');
  assert.equal(resolveEconomyView('contributions', true), 'confederation');
  assert.equal(resolveLedgerKind(null, 'income'), 'income');
  assert.equal(resolveLedgerKind('income', 'loans'), 'income');
  assert.equal(resolveLedgerKind(null, null), 'expense');
});

test('pokazatelji, manjak i grafik po godinama', () => {
  const kpis = Object.fromEntries(buildEconomyKpis(RECORD).map((kpi) => [kpi.key, kpi]));
  assert.equal(kpis.balance.tone, 'red');
  assert.equal(kpis.balance.trend, 'down');
  assert.match(kpis.debt.hint, /rata po potezu/);
  assert.match(resolveShortage(RECORD).text, /Nedostaje/);
  assert.equal(resolveShortage({ ...RECORD, state: { budget: 1000 } }), null);
  const rows = buildYearChartRows(RECORD);
  assert.deepEqual(rows.map((row) => [row.label, Math.round(row.income.width), Math.round(row.expense.width), row.isEstimate]),
    [['1961 (u toku)', 50, 67, true], ['1960', 100, 33, false]]);
  assert.match(rows[1].balanceText, /^\+/);
});

test('pregled izmjena procenata: samo promijenjeni budzeti sa razlikom priliva', () => {
  const categories = [{ key: 'military', label: 'Vojska', share: 40 }, { key: 'industry', label: 'Industrija', share: 60 }, { key: 'foreign', label: 'Spoljni', share: 0 }];
  const changes = describeShareChanges({ military: '50', industry: '50', foreign: '0' }, categories, 1000);
  assert.deepEqual(changes.map((change) => [change.key, change.from, change.to, change.inflowDelta]), [['military', 40, 50, 100], ['industry', 60, 50, -100]]);
  assert.match(changes[1].inflowText, /^−/);
  assert.deepEqual(describeShareChanges({ military: '40', industry: '60', foreign: '0' }, categories, 1000), []);
});
