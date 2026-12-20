import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from './frontendDomHarness.js';

const { Routes, Route } = requireFrontend('react-router-dom');
const Page = loadFrontendModule(fileURLToPath(new URL('../../frontend/src/pages/SimulationDiplomacyPage.jsx', import.meta.url))).default;

test('Svijet otvara matricu i javne sporazume, bez radnji i privatne pošte', async (t) => {
  const originalFetch = globalThis.fetch;
  const answer = holdFetch();
  const h = React.createElement;
  const routes = h(Routes, null, h(Route, { path: '/simulations/:simulationId/diplomacy', element: h(Page) }));
  const view = await mount(routes, { path: '/simulations/3/diplomacy' });
  t.after(async () => { await view.unmount(); globalThis.fetch = originalFetch; });
  const states = [{ id: 1, name: 'Alfa', reputation: 0 }, { id: 2, name: 'Beta', reputation: 0 }];
  const treaty = { id: 1, kind: 'alliance', status: 'active', stateAId: 1, stateBId: 2, terms: {}, endTurn: null, noticeTurn: null };
  await answer('GET', '/simulations/3/diplomacy?view=public', { data: {
    states, relations: [{ stateAId: 1, stateBId: 2, value: 45 }], treaties: [treaty],
    offers: [{ id: 42, terms: { text: 'Privatna ponuda' } }]
  } });
  assert.ok(view.container.querySelector('table[aria-label="Matrica javnih odnosa između država"]'));
  assert.match(view.container.textContent, /45/);
  assert.equal(view.container.querySelectorAll('[role="tab"]').length, 2);
  await click(findButton(view.container, 'Važeći sporazumi'));
  assert.equal(view.location.search, '?tab=treaties');
  assert.match(view.container.textContent, /Savez/);
  assert.doesNotMatch(view.container.textContent, /Privatna ponuda|Pošalji ponudu|Najavi raskid/);
});
