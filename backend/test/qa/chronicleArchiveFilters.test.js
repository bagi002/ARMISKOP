import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, click, findButton, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { requireFrontend } from '../helpers/frontendRenderHarness.js';

// Filteri arhive hronike (REQ-SW-1196, #569): automatski izbor prati rezultate, izričito izdanje van filtera
// dobija objašnjenje, a čekanje na nove rezultate je označeno.
const Page = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/pages/SimulationChroniclePage.jsx', import.meta.url))).default;
const { Route, Routes } = requireFrontend('react-router-dom');

const edition = (turnNumber, year) => ({ turnNumber, month: 1, year, headline: `Naslov ${turnNumber}`, matchingTitles: [] });
const ALL = [edition(3, 1992), edition(2, 1991), edition(1, 1990)];
const PATH = '/simulations/7/chronicle';
const debounce = () => React.act(() => new Promise((resolve) => { setTimeout(resolve, 300); }));

async function open(search) {
  const answer = holdFetch();
  const element = React.createElement(Routes, null, React.createElement(Route, { path: '/simulations/:simulationId/chronicle', element: React.createElement(Page) }));
  const view = await mount(element, { path: `${PATH}${search}` });
  await answer('GET', '/simulations/7', { data: { id: 7, states: [] } });
  return { view, answer };
}
const params = (view) => new URLSearchParams(view.location.search);
const activeTurn = (view) => view.container.querySelector('.chronicle-timeline-item[aria-current="true"]')?.textContent ?? '';
const text = (view) => view.container.textContent;

async function chooseYear(view, year) {
  const select = view.container.querySelector('select[aria-label="Godina"]');
  await React.act(async () => {
    select.value = String(year);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('automatski izbor prelazi na prvi rezultat filtera, a čekanje je označeno', async () => {
  const { view, answer } = await open('');
  await debounce();
  await answer('GET', '/chronicle/editions', { data: { editions: ALL } });
  assert.match(activeTurn(view), /potez 3/);

  await chooseYear(view, 1990);
  await debounce();
  assert.match(text(view), /Osvježavanje rezultata/);
  assert.equal(view.container.querySelector('.chronicle-archive').getAttribute('aria-busy'), 'true');
  await answer('GET', '/chronicle/editions?year=1990', { data: { editions: [ALL[2]] } });
  assert.doesNotMatch(text(view), /Osvježavanje rezultata/);
  assert.match(activeTurn(view), /potez 1/);
  assert.match(text(view), /Izdanje br\. 1/);
  assert.equal(params(view).get('turn'), null);
  await view.unmount();
});

test('prazan rezultat filtera daje jasno prazno stanje umjesto starog izdanja', async () => {
  const { view, answer } = await open('?year=1991');
  await debounce();
  await answer('GET', '/chronicle/editions', { data: { editions: ALL } });
  await answer('GET', '/chronicle/editions?year=1991', { data: { editions: [] } });
  assert.match(text(view), /Nijedno izdanje ne odgovara filterima/);
  assert.doesNotMatch(text(view), /Izdanje br\./);
  await view.unmount();
});

test('izdanje iz direktnog linka van filtera ostaje uz objašnjenje i prelaz na prvi rezultat', async () => {
  const { view, answer } = await open('?turn=3&year=1990');
  await debounce();
  await answer('GET', '/chronicle/editions', { data: { editions: ALL } });
  await answer('GET', '/chronicle/editions?year=1990', { data: { editions: [ALL[2]] } });
  assert.match(text(view), /Izdanje br\. 3 nije među rezultatima izabranih filtera/);
  await click(findButton(view.container, 'Otvori prvi rezultat'));
  assert.equal(params(view).get('turn'), '1');
  assert.doesNotMatch(text(view), /nije među rezultatima/);
  await view.unmount();
});
