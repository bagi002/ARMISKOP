import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1206 (#579): izuzetak tokom renderovanja prikazuje oporavak umjesto prazne stranice.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { AppCrashBoundary, GameContentBoundary } = loadFrontendModule(src('components/shell/RenderRecovery.jsx'));
const { Link, Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;
const control = { broken: true };
const Dossier = () => {
  if (control.broken) throw new Error('Kontrolisani izuzetak dosijea');
  return h('p', null, 'Dosije države');
};
const Hub = () => h('p', null, 'Središte partije');
const Shell = () => h('div', null,
  h('nav', null, h(Link, { to: '/simulations/4/cities' }, 'Gradovi')),
  h(GameContentBoundary, { simulationId: '4' }, h(Routes, null,
    h(Route, { path: '/simulations/:simulationId', element: h(Hub) }),
    h(Route, { path: '/simulations/:simulationId/cities', element: h('p', null, 'Spisak gradova') }),
    h(Route, { path: '/simulations/:simulationId/states/:stateId', element: h(Dossier) }))));

function quietErrors(t) {
  const original = console.error;
  console.error = () => {};
  t.after(() => { console.error = original; });
}

test('greška ekrana partije: navigacija ostaje, prelazak na drugi ekran radi', async (t) => {
  quietErrors(t);
  control.broken = true;
  const view = await mount(h(Shell), { path: '/simulations/4/states/9' });
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /Ovaj ekran se nije prikazao/);
  assert.ok(view.container.querySelector('[role="alert"]') !== null);
  assert.ok(findButton(view.container, 'Gradovi') !== null, 'komandna traka ostaje');
  await click(findButton(view.container, 'Gradovi'));
  assert.match(view.container.textContent, /Spisak gradova/);
  assert.doesNotMatch(view.container.textContent, /nije prikazao/);
});

test('ponovni pokušaj prikazuje ekran kad greška prođe', async (t) => {
  quietErrors(t);
  control.broken = true;
  const view = await mount(h(Shell), { path: '/simulations/4/states/9' });
  t.after(() => view.unmount());
  control.broken = false;
  await click(findButton(view.container, 'Pokušaj ponovo'));
  assert.match(view.container.textContent, /Dosije države/);
});

test('oporavak vodi u Središte iste partije', async (t) => {
  quietErrors(t);
  control.broken = true;
  const view = await mount(h(Shell), { path: '/simulations/4/states/9' });
  t.after(() => view.unmount());
  await click(findButton(view.container, 'Nazad na Središte'));
  assert.equal(view.location.pathname, '/simulations/4');
  assert.match(view.container.textContent, /Središte partije/);
});

test('greška izvan partije: posebna rezerva sa glavnim menijem i ponovnim pokušajem', async (t) => {
  quietErrors(t);
  control.broken = true;
  const view = await mount(h(AppCrashBoundary, null, h(Dossier)));
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /Prikaz igre nije uspio/);
  assert.equal(view.container.querySelector('a[href="/"]').textContent, 'Glavni meni');
  control.broken = false;
  await click(findButton(view.container, 'Pokušaj ponovo'));
  assert.match(view.container.textContent, /Dosije države/);
});

test('granice su postavljene oko cijele aplikacije i oko ekrana partije', () => {
  assert.match(readFileSync(src('main.jsx'), 'utf8'), /<AppCrashBoundary>\s*<BrowserRouter/);
  assert.match(readFileSync(src('layout/AppLayout.jsx'), 'utf8'), /<GameContentBoundary simulationId={simulationId}>\s*<Suspense fallback={<RouteLoadingFallback \/>}>\s*<ScreenGate><Outlet \/><\/ScreenGate>\s*<\/Suspense>\s*<\/GameContentBoundary>/);
});
