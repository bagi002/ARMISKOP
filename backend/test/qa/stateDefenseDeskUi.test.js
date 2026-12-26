import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { buildPlayDestinations } from '../../../frontend/src/utils/playDeskNav.js';
import { defenseDeskHref, resolveDefenseReturn } from '../../../frontend/src/utils/defenseDeskUi.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { Routes, Route } = requireFrontend('react-router-dom');
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { setModuleView } = load('utils/uiModules.js');
const StatePage = load('pages/SimulationStatePage.jsx').default;
const Defense = load('components/government/defense/StateDefenseDesk.jsx').default;
const GameShell = load('components/shell/GameShell.jsx').default;
const h = React.createElement;
const root = '/simulations/41';
const state = { id: 16, name: 'Riječna republika', playerId: 1, budget: 12500, territoryKm2: 900, color: '#996851' };
const minister = { id: 32, fullName: 'Luka Vuković', perkLevel: 5, perkLabel: 'Organizator' };
const finance = { state, incomeForecast: { total: 1200 }, obligations: { total: 300 },
  budgets: { expectedIncome: 1200, categories: [{ key: 'military', balance: 2700, share: 35, mandatory: 150 }] } };
const options = [
  {
    key: 'defense.armyBudgets', label: 'Raspodjela vojne kase', enabled: true, params: {}, paramSpecs: [],
    lastReport: { spent: 200, available: 2700, turnNumber: 7, actions: ['Primijenjena raspodjela za vojske'], skipped: [] },
    preview: { actions: ['Procjena udjela za sljedeći obračun'], skipped: [] }
  },
  { key: 'defense.generals', label: 'Smjernice za generale', enabled: false, params: {}, paramSpecs: [] }
];

async function openDefense(t, { mode = 'single_player', scenario = 'filled', path = '/states/16?tab=defense', standalone = false, player = 1 } = {}) {
  const originalFetch = globalThis.fetch;
  const simulation = { id: 41, name: 'Partija', mode, states: [state], players: [{ id: 1, name: 'Luka' }], turnNumber: 8, currentYear: 1960, currentMonth: 4 };
  const holder = scenario === 'filled' ? minister : null;
  const cabinet = {
    canHaveGovernment: true, turnNumber: 8, candidates: [],
    posts: [
      { post: 'premier', label: 'Premijer', isPremier: true },
      { post: 'defense', label: 'Ministarstvo odbrane', holder }
    ],
    pendingDecisions: scenario === 'filled' ? [
      { id: 1, post: 'defense', optionKey: 'defense.armyBudgets', kind: 'budget', summary: 'Potvrdi izdvajanje za vojske', expiresTurn: 9 },
      { id: 2, post: 'education', kind: 'other', summary: 'Odluka obrazovanja', expiresTurn: 8 }
    ] : []
  };
  const mandate = { ...(!holder ? { acting: true } : { holder }), isMinisterPost: true, options: scenario === 'vacant' ? [] : options, changes: [] };
  globalThis.localStorage.setItem('armiskop.multiplayer.seat.41', String(player));
  globalThis.fetch = async (url) => {
    const request = new URL(url).pathname.replace('/api' + root, '');
    const payload = request === '' ? simulation
      : request === '/states/16/economy' ? { state, simulation, cities: [], factories: [], armies: [] }
      : request === '/states/16/finances' ? { ...finance, simulation }
      : request === '/states/16/government' ? cabinet
      : request === '/states/16/government/mandates/defense' ? mandate
      : request === '/states/16/army-budgets' ? { military: 2700, unassigned: { balance: 700, percent: 30 }, armies: [
        { armyId: 5, name: 'Prva armija', balance: 2000, percent: 70, spendable: 2000, coverageTurns: 20,
          obligations: { total: 100 }, lastTurnExpenses: { total: 90 } }
      ] }
      : request === '/states/16/army-shortages' ? { armies: [{ armyId: 5, name: 'Prva armija', stateId: 16, rows: [
        { value: 'pvo', label: 'PVO', missing: 40, unitCount: 2, fromReserve: 8, arriving: 0, toBuy: 32 },
        { value: 'aircraft', label: 'Avioni', missing: 6, unitCount: 1, fromReserve: 6, arriving: 0, toBuy: 0 }] }] }
      : request === '/multiplayer/status' ? { turnNumber: 8, players: [{ id: 1, ready: false }], proposals: [] } : {};
    return new Response(JSON.stringify({ data: payload }));
  };
  const routes = h(Routes, null,
    h(Route, { path: '/simulations/:simulationId/states/:stateId', element: h(StatePage) }),
    h(Route, { path: '/simulations/:simulationId/armies', element: h('p', null, 'Registar vojski') }));
  const view = await mount(standalone ? h(MultiplayerProvider, { simulationId: 41 },
    h(Defense, { simulationId: 41, stateId: 16, finances: { record: finance } }))
    : h(MultiplayerProvider, { simulationId: 41 }, h(GameShell, { simulationId: 41 }, routes)), { path: root + path });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = originalFetch;
    globalThis.localStorage.removeItem('armiskop.multiplayer.seat.41');
    setModuleView('defense', 'komanda');
  });
  return view;
}
function button(container, label) {
  const item = findButton(container, label);
  assert.ok(item, label);
  return item;
}

test('Odbrana ima isto odredište iz Vojske i Vlade, a povratak čuva kontekst', async (t) => {
  const view = await openDefense(t, { path: '/states/16?tab=government&from=%2Fsimulations%2F41%2Fstates%3Fq%3DRijeka' });
  await click(view.container.querySelector('[data-post="defense"]'));
  await click(button(document, 'Otvori Odbranu'));
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('tab'), 'defense');
  const overview = view.container.querySelector('.ks-defense-overview').textContent;
  assert.match(overview, /Kasa Vojska.*2.700 EUR.*Luka Vuković.*1 od 2 smjernica uključeno/);
  assert.match(view.container.querySelector('.ks-defense-overview').textContent, /Potvrdi izdvajanje za vojske/);
  assert.doesNotMatch(view.container.querySelector('.ks-defense-overview').textContent, /Odluka obrazovanja/);

  await click(button(view.container, 'Otvori izvještaj'));
  const report = view.container.querySelector('.ks-defense-report-main').textContent;
  assert.match(report, /IzvršenoPotez 7.*Primijenjena raspodjela.*PlaniranoProcjena za sljedeći potez.*Procjena udjela/);
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Izvještaj Ministarstva odbrane');

  await click(button(view.container, 'Nazad u Vladu'));
  const returned = new URLSearchParams(view.location.search);
  assert.equal(returned.get('from'), root + '/states?q=Rijeka');
  assert.equal(document.activeElement.getAttribute('data-post'), 'defense');

  await click(button(view.container, 'Vojska'));
  await click(button(view.container, 'Odbrana'));
  assert.match(view.container.querySelector('.ks-destinations-context').textContent, /Nazad u Vojsku/, 'povratak stoji uz odredišta');
  await click(button(view.container, 'Nazad u Vojsku'));
  assert.equal(view.location.pathname + view.location.search, root + '/armies?mine=1');
});

test('v.d. ima smjernice i potrošnju', async (t) => {
  const acting = await openDefense(t, { scenario: 'acting', mode: 'multiplayer', standalone: true });
  assert.match(acting.container.querySelector('.ks-defense-overview').textContent, /Vršilac dužnosti \(v.d.\).*1 od 2/);
  await click(button(acting.container, 'Potrošnja'));
  assert.match(acting.container.querySelector('.ks-defense-spending').textContent, /2.700 EUR.*420 EUR.*150 EUR/);
  await click(button(acting.container, 'Mandat'));
  assert.match(acting.container.textContent, /uključene smjernice vodi vršilac dužnosti/i);
});

test('prazan resor u GM-u zadržava raspoloživa prava i oznaku praznog izvještaja', async (t) => {
  const view = await openDefense(t, { scenario: 'vacant', mode: 'gm', path: '/states/16?tab=defense&defenseView=report' });
  assert.match(view.container.textContent, /Izvještaji i planovi smjernica nisu dostupni/);
  await click(button(view.container, 'Zatvori'));
  assert.match(view.container.textContent, /Mjesto je upražnjeno.*Nijedna smjernica nije uključena/);
  assert.ok(findButton(view.container, 'Imenuj'), 'imenovanje stoji uz prazno mjesto');
  await click(button(view.container, 'Mandat'));
  assert.match(view.container.querySelector('.ks-bar').textContent, /Upražnjeno.*Nema uključenih smjernica/);
  assert.ok(findButton(view.container, 'Imenuj'));
});

test('u režimu samo za čitanje postojeći mandat prikazuje podatke i zaključava radnje', async (t) => {
  const view = await openDefense(t, { mode: 'multiplayer', standalone: true, player: 2, path: '/states/16?tab=defense&defenseView=mandate' });
  assert.match(view.container.textContent, /Samo pregled.*Smjernice mijenja ovlašćeni igrač/);
  const switches = view.container.querySelectorAll('[role="switch"]');
  assert.ok(switches.length >= 2);
  assert.ok(switches.every((control) => control.hasAttribute('disabled')));
});

test('povratna adresa dozvoljava samo očekivana odredišta iz iste partije', () => {
  const path = root + '/armies?mine=1&q=Rijeka';
  const to = buildPlayDestinations(41, 16, { pathname: root + '/armies', search: '?mine=1&q=Rijeka' }).military.at(-1).to;
  assert.equal(to, defenseDeskHref(41, 16, path));
  assert.deepEqual(resolveDefenseReturn(new URL(to, 'https://example.invalid').searchParams, 41, 16), { to: path, label: 'Nazad u Vojsku' });
  assert.equal(resolveDefenseReturn(new URLSearchParams({ from: 'https://example.invalid' + path }), 41, 16), null);
  assert.equal(resolveDefenseReturn(new URLSearchParams({ from: '/simulations/42/armies' }), 41, 16), null);
});

test('stara kartica Vojska svoje države vodi na Odbranu → Budžeti vojski i čuva povratak (Issue #787)', async (t) => {
  const from = encodeURIComponent('/simulations/41/states?q=Rijeka');
  const view = await openDefense(t, { path: `/states/16?tab=armies&from=${from}` });
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('tab'), 'defense');
  assert.equal(params.get('defenseView'), 'budgets');
  assert.equal(params.get('from'), '/simulations/41/states?q=Rijeka');
  const active = view.container.querySelector('[role="tab"][aria-selected="true"]');
  assert.equal(active?.textContent, 'Budžeti vojski');
  assert.match(view.container.textContent, /Prva armija/);
  assert.doesNotMatch(view.container.textContent, /Otvori Ministarstvo odbrane/, 'nema stare stranice Vojska');
});

test('Potrošnja u Odbrani otvara Budžeti vojski unutar iste kartice', async (t) => {
  const view = await openDefense(t, { path: '/states/16?tab=defense&defenseView=spending' });
  await click(button(view.container, 'Budžeti vojski'));
  const params = new URLSearchParams(view.location.search);
  assert.equal(params.get('tab'), 'defense');
  assert.equal(params.get('defenseView'), 'budgets');
  assert.match(view.container.textContent, /Prva armija/);
});

test('Pregled: manjak vodi na narudžbu, detalj se otvara desno, a bez prava nema radnji (Issue #888)', async (t) => {
  const view = await openDefense(t, { scenario: 'vacant' });
  assert.match(view.container.querySelector('.ks-defense-shortage').textContent, /Manjak · Prva armija.*PVO.*stvarno fali 32.*Avioni.*pokriveno/);
  const order = findButton(view.container, 'Naruči 32 PVO');
  const params = new URL(order.getAttribute('href'), 'https://example.invalid').searchParams;
  assert.deepEqual([params.get('army'), params.get('category')], ['5', 'pvo']);
  assert.equal(button(view.container, 'Imenuj').hasAttribute('disabled'), true, 'nema kandidata');
  assert.match(view.container.textContent, /U državi nema slobodnih inženjera/);
  await click(button(view.container, 'Istorija'));
  assert.equal(new URLSearchParams(view.location.search).get('defenseView'), 'history');
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Istorija Ministarstva odbrane');
  assert.ok(findButton(view.container, 'Naruči 32 PVO'), 'glavna radnja ostaje uz otvoren detalj');
  await click(button(view.container, 'Zatvori'));
  assert.equal(new URLSearchParams(view.location.search).get('defenseView'), null);

  const readOnly = await openDefense(t, { mode: 'multiplayer', standalone: true, player: 2, scenario: 'vacant' });
  assert.match(readOnly.container.textContent, /stvarno fali 32.*Mjesto je upražnjeno/);
  for (const label of ['Naruči 32 PVO', 'Imenuj', 'Uredi']) assert.equal(Boolean(findButton(readOnly.container, label)), false, label);
});
