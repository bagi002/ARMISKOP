import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// Issue #798 (REQ-SW-1325): Odbrana → Budžeti vojski je u stilu Komandnog stola i ne gubi podatke ni radnje starog panela.
// React pri učitavanju provjerava da li dokument podržava događaj input, pa se to postavlja prije okvira testa.
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const Defense = load('components/government/defense/StateDefenseDesk.jsx').default;
const { buildArmyBudgetRows, summarizeArmyBudgets } = load('utils/defenseArmyBudgetsUi.js');
const h = React.createElement;
const source = (path) => readFileSync(new URL(`../../../frontend/src/${path}`, import.meta.url), 'utf8');

const budgets = {
  military: 2700,
  unassigned: { balance: 700, percent: 30 },
  armies: [
    { armyId: 5, name: 'Prva armija', balance: 2000, percent: 50, spendable: 1500, coverageTurns: 20,
      obligations: { salary: 60, upkeep: 40, installments: 0, total: 100 }, lastTurnExpenses: { total: 90 } },
    { armyId: 6, name: 'Druga armija', balance: -300, percent: 20, spendable: 0, coverageTurns: 0,
      obligations: { salary: 50, upkeep: 0, installments: 25, total: 75 }, lastTurnExpenses: { total: 0 } }
  ]
};

async function openBudgets(t, { player = 1, abroad = null } = {}) {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname.replace('/api/simulations/41', '');
    calls.push({ path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null });
    const payload = path === '' ? { id: 41, mode: 'single_player', states: [{ id: 16, playerId: 1 }], players: [{ id: 1 }] }
      : path.startsWith('/states/16/army-budgets') ? budgets
      : path === '/states/16/government' ? { canHaveGovernment: true, posts: [], candidates: [] }
      : path === '/states/16/government/mandates/defense' ? { acting: true, options: [], changes: [] } : {};
    return new Response(JSON.stringify({ data: payload }));
  };
  globalThis.localStorage.setItem('armiskop.multiplayer.seat.41', String(player));
  const view = await mount(h(MultiplayerProvider, { simulationId: 41 },
    h(Defense, { simulationId: 41, stateId: 16, finances: { record: null }, abroad })),
  { path: '/simulations/41/states/16?tab=defense&defenseView=budgets' });
  await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
    globalThis.localStorage.removeItem('armiskop.multiplayer.seat.41');
  });
  return { view, calls };
}

test('redovi i nalaz: nacrt, razlika, neraspoređeno i vojske u minusu', () => {
  const draft = { 5: '60', 6: '20' };
  const rows = buildArmyBudgetRows(budgets, draft);
  assert.deepEqual(rows.map(({ key, share, delta }) => [key, share, delta]), [['5', 50, 10], ['6', 20, 0], ['unassigned', 30, -10]]);
  assert.equal(rows[2].value, 20);
  assert.equal(rows[1].coverage.tone, 'bad');
  const summary = summarizeArmyBudgets(budgets, draft);
  assert.equal(summary.obligations, 175);
  assert.equal(summary.finding.text, 'U minusu: Druga armija.');
  assert.equal(summary.status.tone, 'warn');
  assert.equal(summarizeArmyBudgets(budgets, { 5: '90', 6: '20' }).valid, false);
});

test('Budžeti vojski su ploča Komandnog stola bez starih kartica i sa svim podacima starog panela', async (t) => {
  const { view } = await openBudgets(t);
  const desk = view.container.querySelector('.ks-budget-desk.ks-defense-budgets');
  assert.ok(desk, 'raspored Raspodjele: radna ploča i dosije');
  for (const legacy of ['.army-budgets-view', '.dash-card', '.army-budget-card', '.budget-allocation', '.budget-summary']) {
    assert.equal(view.container.querySelectorAll(legacy).length, 0, `nema stare klase ${legacy}`);
  }
  const text = desk.textContent;
  for (const fact of ['Raspodjela kase Vojska', 'U kasi', '2.700', 'Neraspoređeno', '700', 'Obaveze vojski', '−175', 'U minusu: Druga armija.',
    'Važi sada', 'Nacrt', 'Razlika', 'Pokrivenost', 'pokriva 20 poteza', 'ne pokriva ni 1 potez',
    'Plate / potez', 'Održavanje / potez', 'Raspoloživo za kupovinu', '1.500', 'Potrošeno prošli potez', '−90', 'Kako rade budžeti vojski']) {
    assert.ok(text.includes(fact), `prikazano: ${fact}`);
  }
  for (const action of ['Jednako svima', 'Poništi nacrt', 'Sačuvaj procente', 'Otvori vojsku', 'Prenesi novac']) assert.ok(findButton(desk, action), action);
  assert.equal(view.container.querySelector('.ks-bar-tabs').textContent.includes('Izvan države'), false, 'bez mirovnih snaga nema kartice');
});

test('nacrt procenata se čuva, a izbor reda otvara dosije i prenos ka toj vojsci', async (t) => {
  const { view, calls } = await openBudgets(t);
  const input = view.container.querySelector('input[aria-label="Nacrt za Druga armija"]');
  await React.act(async () => {
    input.type = 'number';
    input.value = '10';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.match(view.container.textContent, /Nacrt nije sačuvan: vojskama 60%, neraspoređeno 40%/);
  await click(findButton(view.container, 'Sačuvaj procente'));
  const save = calls.find(({ path, method }) => method === 'POST' && path.endsWith('/army-budgets/shares'));
  assert.deepEqual(save?.body, { shares: { 5: 50, 6: 10 } });

  await click(findButton(view.container, 'Druga armija'));
  const dossier = view.container.querySelector('.ks-budget-inspector');
  assert.match(dossier.textContent, /Druga armija/);
  assert.match(dossier.textContent, /Rate ugovora \/ potez/);
  await click(findButton(dossier, 'Prenesi novac'));
  const dialog = document.body.querySelector('[role="dialog"]');
  assert.ok(dialog, 'prenos je u dijalogu');
  const target = dialog.querySelectorAll('.budget-transfer-pot')[1];
  assert.match(target.textContent, /Stanje: -300 EUR/, 'cilj je izabrana vojska (Druga armija u minusu)');
});

test('samo pregled za tuđu državu i kartica Izvan države kada država šalje jedinice', async (t) => {
  const { view } = await openBudgets(t, { player: 2, abroad: h('section', { className: 'dash-card' }, 'Jedinice kod saveznika') });
  assert.match(view.container.textContent, /Samo pregled\. Procente i prenose mijenja vlasnik države\./);
  assert.equal(findButton(view.container, 'Sačuvaj procente'), null);
  assert.equal(view.container.querySelector('input[aria-label^="Nacrt za"]'), null);
  await click(findButton(view.container.querySelector('.ks-bar-tabs'), 'Izvan države'));
  assert.match(view.container.querySelector('.ks-defense-abroad').textContent, /Jedinice kod saveznika/);
});

test('Odbrana više ne koristi stari ArmyBudgetsPanel', () => {
  assert.doesNotMatch(source('components/government/defense/StateDefenseDesk.jsx'), /ArmyBudgetsPanel/);
  assert.match(source('styles/ks-defense.css'), /\.ks-defense-budget-balance/);
});
