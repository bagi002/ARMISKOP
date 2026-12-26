import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const SimulationMapPage = load('pages/SimulationMapPage.jsx').default;
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;

function renderMapRoute() {
  return h(Routes, null, h(Route, { path: '/simulations/:simulationId/map', element: h(SimulationMapPage) }));
}

async function openMapPage(t, simulationId = '261') {
  const beforeFetch = globalThis.fetch;
  const answer = holdFetch();
  const view = await mount(renderMapRoute(), { path: `/simulations/${simulationId}/map` });
  t.after(async () => {
    await view.unmount();
    globalThis.fetch = beforeFetch;
  });
  return { view, answer };
}

test('učitavanje, greška i prazno stanje mape koriste Komandni sto (REQ-SW-1354)', async (t) => {
  const { view, answer } = await openMapPage(t);
  const { container } = view;

  const loadingScope = container.querySelector('[data-tour="page-map"]');
  assert.equal(loadingScope.getAttribute('data-ui-style'), 'komanda');
  assert.ok(loadingScope.matches('.ks-screen.ks-pending'));
  assert.ok(!loadingScope.matches('.map-page-state'));
  assert.ok(!loadingScope.querySelector('.ui-loading'));
  const statusPlate = loadingScope.querySelector('.ks-entry-loading');
  assert.ok(statusPlate);
  assert.equal(statusPlate.querySelector('[role="status"]').textContent, 'Učitavanje mape…');

  await answer('GET', '/simulations/261/map', { message: 'Mapa trenutno nije dostupna' }, 503);
  const errorScope = container.querySelector('[data-tour="page-map"]');
  assert.equal(errorScope.getAttribute('data-ui-style'), 'komanda');
  assert.ok(errorScope.matches('.ks-pending'));
  assert.match(errorScope.querySelector('[role="alert"]').textContent, /Mapa nije učitana.*Mapa trenutno nije dostupna/);
  assert.equal(findButton(errorScope, 'Nazad na Središte').getAttribute('href'), '/simulations/261');

  await click(findButton(errorScope, 'Pokušaj ponovo'));
  await answer('GET', '/simulations/261/map', { data: { map: null, states: [] } });
  const emptyScope = container.querySelector('[data-tour="page-map"]');
  assertSameNode(emptyScope, container.querySelector('[data-ui-style="komanda"]'));
  assert.ok(emptyScope.matches('.ks-map-empty'));
  assert.match(emptyScope.textContent, /Ova partija još nema mapu/);
  assert.ok(findButton(emptyScope, 'Napravi mapu'));
  assert.equal(findButton(emptyScope, 'Nazad na Središte').getAttribute('href'), '/simulations/261');
});

