import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

import { RELATION_LEVELS, resolveRelationLevel } from '../../../shared/diplomacy/relationPolicy.js';
import { buildRelationRows } from '../../../frontend/src/utils/relationsUi.js';
import { WORLD_RELATION_LEGEND, listWorldRelations } from '../../../frontend/src/utils/worldRelationsMapUi.js';

const { Routes, Route } = requireFrontend('react-router-dom');
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const Page = load('pages/SimulationDiplomacyPage.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { setModuleView, CLASSIC_VIEW, KOMANDA_VIEW } = load('utils/uiModules.js');

test('stara adresa matrice otvara kartu s istom državom, a sporazumi imaju svoju karticu', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const routes = h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) }));
  const view = await mount(routes, { path: '/simulations/3/diplomacy?tab=matrix&state=2' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  const states = [{ id: 1, name: 'Alfa', reputation: 0 }, { id: 2, name: 'Beta', reputation: 0 }];
  const treaty = { id: 1, kind: 'alliance', status: 'active', stateAId: 1, stateBId: 2, terms: {}, endTurn: null, noticeTurn: null };
  await answer('GET', '/simulations/3/diplomacy?view=public', { data: {
    states, relations: [{ stateAId: 1, stateBId: 2, value: 45 }], treaties: [treaty],
    offers: [{ id: 42, terms: { text: 'Privatna ponuda' } }]
  } });
  await answer('GET', '/simulations/3/map', { data: { map: null } });
  assert.match(view.container.querySelector('.ks-world-report-heading').textContent, /^Beta/);
  assert.match(view.container.textContent, /45/);
  assert.equal(view.container.querySelectorAll('[role="tab"]').length, 2);
  assert.doesNotMatch(view.container.textContent, /Matrica odnosa/);
  await click(findButton(view.container, 'Važeći sporazumi'));
  assert.equal(view.location.search, '?tab=treaties&state=2');
  assert.match(view.container.textContent, /Savez/);
  assert.doesNotMatch(view.container.textContent, /Privatna ponuda|Pošalji ponudu|Najavi raskid/);
});

test('karta otvara javne odnose izabrane države i čuva izbor kroz kartice', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const routes = h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) }));
  const view = await mount(routes, { path: '/simulations/13/diplomacy' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  const states = [{ id: 1, name: 'Alfa', reputation: 0 }, { id: 2, name: 'Beta', reputation: 0 }, { id: 3, name: 'Gama', reputation: 0 }];
  await answer('GET', '/simulations/13/diplomacy?view=public', { data: {
    states, relations: [{ stateAId: 1, stateBId: 2, value: 45 }, { stateAId: 1, stateBId: 3, value: -20 }],
    treaties: [], turnNumber: 4
  } });
  await answer('GET', '/simulations/13/map', { data: {
    map: { cols: 4, rows: 2, landCells: [0, 1, 2, 3, 4, 5, 6, 7],
      holders: [1, 1, 1, 1, 2, 2, 2, 2], officials: [1, 1, 2, 2, 1, 1, 2, 2] }
  } });
  const container = view.container;
  const svg = container.querySelector('.ks-world-map-svg');
  const report = container.querySelector('.ks-world-map-report');
  assert.match(report.textContent, /BetaDobri\+45/);
  const beta = svg.querySelectorAll('path[role="button"]').find((entry) => entry.getAttribute('aria-label').startsWith('Beta'));
  assert.ok(beta);
  await click(beta);
  assert.equal(view.location.search, '?tab=map&state=2');
  assert.equal(beta.getAttribute('aria-pressed'), 'true');
  assert.match(report.textContent, /GamaNeutralni0/);
  const dossier = report.querySelector('a').getAttribute('href');
  assert.equal(new URL(dossier, 'https://local').searchParams.get('ministryFrom'), '/simulations/13/diplomacy?tab=map&state=2');
  await click(findButton(container, 'Važeći sporazumi'));
  assert.equal(view.location.search, '?tab=treaties&state=2');
  await click(findButton(container, 'Karta odnosa'));
  assert.equal(view.location.search, '?tab=map&state=2');
  assert.match(container.querySelector('.ks-world-report-heading').textContent, /^BetaReputacija 0$/);
  const alfa = container.querySelector('.ks-world-map-svg').querySelectorAll('path[role="button"]')
    .find((entry) => entry.getAttribute('aria-label').startsWith('Alfa'));
  alfa.focus();
  await press('Enter');
  assert.equal(view.location.search, '?tab=map&state=1');
  assert.match(container.querySelector('.ks-world-map-report').textContent, /GamaHladni-20/);
  const legend = container.querySelector('.ks-world-relation-legend');
  const legendLabels = [...legend.querySelectorAll('.ks-world-relation-band')].map((node) => node.textContent);
  assert.deepEqual(legendLabels, [...RELATION_LEVELS].reverse().map((level) => level.label));
  assert.equal(legendLabels.length, 5);
  assert.equal(legend.querySelector('.ks-world-relation-ticks').textContent, '−100−50−15+15+50+100');
});

test('poređenje država radi i kada partija nema mapu', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const view = await mount(h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) })),
    { path: '/simulations/14/diplomacy?tab=map&state=2' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  await answer('GET', '/simulations/14/diplomacy?view=public', { data: {
    states: [{ id: 1, name: 'Alfa' }, { id: 2, name: 'Beta' }],
    relations: [{ stateAId: 2, stateBId: 1, value: 70 }], treaties: []
  } });
  await answer('GET', '/simulations/14/map', { data: { map: null } });
  assert.match(view.container.textContent, /Partija nema mapu/);
  assert.match(view.container.querySelector('.ks-world-map-report').textContent, /AlfaPrijateljski\+70/);
});

test('karta počinje državom iz HUD-a i zadržava javne ocjene prema drugim državama', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const seat = 'armiskop.multiplayer.seat.16';
  const activeState = 'armiskop:active-state:16';
  localStorage.setItem(seat, '1');
  localStorage.setItem(activeState, '2');
  const routes = h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 16 }, routes), { path: '/simulations/16/diplomacy' });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem(seat);
    localStorage.removeItem(activeState);
    globalThis.fetch = originalFetch;
  });
  const states = [{ id: 1, name: 'Alfa', playerId: 1 }, { id: 2, name: 'Beta', playerId: 1 }, { id: 3, name: 'Gama', playerId: 3 }];
  await answer('GET', '/simulations/16', { data: { id: 16, name: 'Partija', mode: 'multiplayer', players: [{ id: 1, name: 'Ana' }], states } });
  await answer('GET', '/simulations/16/diplomacy?view=public', { data: {
    states, relations: [{ stateAId: 1, stateBId: 2, value: 40 }, { stateAId: 2, stateBId: 3, value: -70 }],
    treaties: [{ kind: 'alliance', status: 'active', stateAId: 2, stateBId: 3 }]
  } });
  await answer('GET', '/simulations/16/map', { data: {
    map: { cols: 4, rows: 2, landCells: [0, 1, 2, 3, 4, 5, 6, 7], officials: [1, 1, 2, 3, 1, 1, 2, 3] }
  } });
  const container = view.container;
  const selected = container.querySelector('path[aria-pressed="true"]');
  assert.match(selected.getAttribute('aria-label'), /Beta, izabrana država/);
  assert.match(container.querySelector('.ks-world-map-report').textContent, /AlfaDobri\+40[\s\S]*GamaNeprijateljski-70/);
  const url = new URL(container.querySelector('.ks-world-report-actions').querySelector('a').getAttribute('href'), 'https://local');
  assert.equal(url.pathname, '/simulations/16/states/2');
  assert.equal(url.searchParams.get('tab'), 'relations');
  await click(findButton(container, 'Važeći sporazumi'));
  assert.match(container.textContent, /Nema važećih javnih sporazuma između drugih država/);
});

test('razvojni prikaz koristi spisak javnih odnosa umjesto matrice', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  setModuleView('worldDiplomacy', CLASSIC_VIEW);
  const view = await mount(h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) })),
    { path: '/simulations/17/diplomacy?tab=matrix&state=2' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; setModuleView('worldDiplomacy', KOMANDA_VIEW); });
  await answer('GET', '/simulations/17/diplomacy?view=public', { data: {
    states: [{ id: 1, name: 'Alfa' }, { id: 2, name: 'Beta' }],
    relations: [{ stateAId: 1, stateBId: 2, value: -15 }], treaties: []
  } });
  assert.doesNotMatch(view.container.textContent, /Matrica odnosa/);
  assert.match(view.container.querySelector('.world-relations-list').textContent, /AlfaNeutralni-15/);
});

test('intenzitet nijanse raste od slabe do jake vrijednosti za oba znaka', () => {
  const values = [-150, -55, -2, 0, 8, 56, 100];
  const rows = listWorldRelations([{ id: 1 }, ...values.map((value, index) => ({ id: index + 2, name: String(value) }))],
    values.map((value, index) => ({ stateAId: 1, stateBId: index + 2, value })), 1);
  const strengths = new Map(rows.map(({ value, strength }) => [value, strength]));
  assert.equal(strengths.get(0), 0);
  for (const [low, middle, high] of [[8, 56, 100], [-2, -55, -150]]) {
    assert.ok(strengths.get(low) < strengths.get(middle));
    assert.ok(strengths.get(middle) < strengths.get(high));
    assert.equal(strengths.get(high), 92);
  }
});

test('karta Svijeta i ekran Odnosi daju iste nazive nivoa i legenda pokriva svih pet nivoa', () => {
  const cases = [
    [-51, 'Neprijateljski', 'negative'],
    [-50, 'Hladni', 'negative'],
    [-16, 'Hladni', 'negative'],
    [-15, 'Neutralni', 'negative'],
    [-8, 'Neutralni', 'negative'],
    [0, 'Neutralni', 'neutral'],
    [15, 'Dobri', 'positive'],
    [16, 'Dobri', 'positive'],
    [50, 'Prijateljski', 'positive']
  ];
  const states = [{ id: 1, name: 'Polazna' }, ...cases.map(([value], index) => ({ id: index + 2, name: `D${value}` }))];
  const worldRows = listWorldRelations(states, cases.map(([value], index) => ({ stateAId: 1, stateBId: index + 2, value })), 1);
  const relationRows = buildRelationRows(1, { relations: cases.map(([value], index) => ({ stateId: index + 2, name: `D${value}`, value })) });
  const worldByValue = new Map(worldRows.map((row) => [row.value, row]));
  const screenByValue = new Map(relationRows.map((row) => [row.value, row]));
  for (const [value, expectedLabel, expectedTone] of cases) {
    assert.equal(worldByValue.get(value).label, expectedLabel);
    assert.equal(worldByValue.get(value).label, resolveRelationLevel(value).label);
    assert.equal(worldByValue.get(value).label, screenByValue.get(value).levelLabel);
    assert.equal(worldByValue.get(value).tone, expectedTone);
  }
  assert.deepEqual(WORLD_RELATION_LEGEND.map((item) => item.label), [...RELATION_LEVELS].reverse().map((level) => level.label));
});
