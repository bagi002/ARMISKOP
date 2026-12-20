import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press, requireFrontend } from './frontendDomHarness.js';

const { Routes, Route } = requireFrontend('react-router-dom');
const Page = loadFrontendModule(fileURLToPath(new URL('../../frontend/src/pages/SimulationDiplomacyPage.jsx', import.meta.url))).default;

test('Svijet otvara matricu i javne sporazume, bez radnji i privatne pošte', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const routes = h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) }));
  const view = await mount(routes, { path: '/simulations/3/diplomacy?tab=matrix' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  const states = [{ id: 1, name: 'Alfa', reputation: 0 }, { id: 2, name: 'Beta', reputation: 0 }];
  const treaty = { id: 1, kind: 'alliance', status: 'active', stateAId: 1, stateBId: 2, terms: {}, endTurn: null, noticeTurn: null };
  await answer('GET', '/simulations/3/diplomacy?view=public', { data: {
    states, relations: [{ stateAId: 1, stateBId: 2, value: 45 }], treaties: [treaty],
    offers: [{ id: 42, terms: { text: 'Privatna ponuda' } }]
  } });
  assert.ok(view.container.querySelector('table[aria-label="Matrica javnih odnosa između država"]'));
  assert.match(view.container.textContent, /45/);
  assert.equal(view.container.querySelectorAll('[role="tab"]').length, 3);
  await click(findButton(view.container, 'Važeći sporazumi'));
  assert.equal(view.location.search, '?tab=treaties');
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
  assert.match(report.textContent, /BetaPozitivan\+45/);
  const beta = svg.querySelectorAll('path[role="button"]').find((entry) => entry.getAttribute('aria-label').startsWith('Beta'));
  assert.ok(beta);
  await click(beta);
  assert.equal(view.location.search, '?tab=map&state=2');
  assert.equal(beta.getAttribute('aria-pressed'), 'true');
  assert.match(report.textContent, /GamaNeutralan0/);
  const dossier = report.querySelector('a').getAttribute('href');
  assert.equal(new URL(dossier, 'https://local').searchParams.get('ministryFrom'), '/simulations/13/diplomacy?tab=map&state=2');
  await click(findButton(container, 'Matrica odnosa'));
  assert.equal(view.location.search, '?tab=matrix&state=2');
  assert.match(container.querySelector('tr[aria-current]').textContent, /^Beta/);
  await click(findButton(container, 'Karta odnosa'));
  assert.equal(view.location.search, '?tab=map&state=2');
  assert.match(container.querySelector('.ks-world-report-heading').textContent, /^Beta$/);
  const alfa = container.querySelector('.ks-world-map-svg').querySelectorAll('path[role="button"]')
    .find((entry) => entry.getAttribute('aria-label').startsWith('Alfa'));
  alfa.focus();
  await press('Enter');
  assert.equal(view.location.search, '?tab=map&state=1');
  assert.match(container.querySelector('.ks-world-map-report').textContent, /GamaNegativan-20/);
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
  assert.match(view.container.querySelector('.ks-world-map-report').textContent, /AlfaPozitivan\+70/);
});
