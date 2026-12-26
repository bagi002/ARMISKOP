import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1197 (#570): nepoznata adresa ne vraća tiho u glavni meni.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { default: RouteNotFound } = loadFrontendModule(src('components/shell/RouteNotFound.jsx'));
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;
const Hub = () => h('p', null, 'Središte partije');
const Menu = () => h('p', null, 'Glavni meni igre');

// Isti raspored ruta kao u App.jsx: poznata ruta partije, rezerva u partiji i opšta rezerva.
const routes = () => h(Routes, null,
  h(Route, { path: '/', element: h(Menu) }),
  h(Route, { path: '/simulations/:simulationId', element: h(Hub) }),
  h(Route, { path: '/simulations/:simulationId/*', element: h(RouteNotFound) }),
  h(Route, { path: '*', element: h(RouteNotFound) }));

test('nepoznat ekran u partiji ostaje na adresi i vodi u Središte iste partije', async (t) => {
  const view = await mount(routes(), { path: '/simulations/12/vojskee' });
  t.after(() => view.unmount());
  assert.equal(view.location.pathname, '/simulations/12/vojskee');
  assert.match(view.container.textContent, /Ova stranica ne postoji/);
  assert.match(view.container.textContent, /„\/simulations\/12\/vojskee“ ne vodi ni na jedan ekran ove partije/);
  assert.ok(view.container.querySelector('[role="status"]') !== null);
  await click(findButton(view.container, 'Nazad na Središte'));
  assert.equal(view.location.pathname, '/simulations/12');
  assert.match(view.container.textContent, /Središte partije/);
});

test('nepoznata adresa izvan partije nudi glavni meni', async (t) => {
  const view = await mount(routes(), { path: '/nesto/staro' });
  t.after(() => view.unmount());
  assert.equal(view.location.pathname, '/nesto/staro');
  assert.match(view.container.textContent, /ne vodi ni na jedan ekran igre/);
  assert.ok(findButton(view.container, 'Nazad na Središte') === null);
  await click(findButton(view.container, 'Glavni meni'));
  assert.equal(view.location.pathname, '/');
});

test('App: rezervne rute su u okviru igre, bez tihog preusmjeravanja, a stari linkovi ostaju', () => {
  const app = readFileSync(src('App.jsx'), 'utf8');
  assert.doesNotMatch(app, /path="\*" element={<Navigate/);
  const layoutEnd = app.lastIndexOf('</Route>');
  for (const route of ['<Route path="/simulations/:simulationId/*" element={<RouteNotFound />} />', '<Route path="*" element={<RouteNotFound />} />']) {
    assert.ok(app.includes(route) && app.indexOf(route) < layoutEnd, `${route} je unutar AppLayout`);
  }
  assert.match(app, /path="\/simulations\/:simulationId\/economy" element={<LegacyEconomyRedirect \/>}/);
  assert.match(app, /path="\/simulations\/:simulationId\/my-state" element={<MyStateRedirect \/>}/);
});
