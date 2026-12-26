import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press, requireFrontend } from '../helpers/frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const Page = load('pages/SimulationStatisticsPage.jsx').default;
const { Route, Routes } = requireFrontend('react-router-dom');
const { readSavedStateIds, writeSavedStateIds } = load('utils/statisticsStatesSelectionUi.js');
const turns = Array.from({ length: 36 }, (_, index) => ({ turnNumber: index + 1, month: index % 12 + 1, year: 1960 + Math.floor(index / 12) }));
const points = turns.map(({ turnNumber }) => ({ turnNumber, armyPoints: turnNumber === 1 ? 0 : turnNumber * 10 }));
const longName = 'Savezna Republika Sjevernih Primorskih i Planinskih Pokrajina';
const record = {
  simulation: { name: 'Partija' },
  turns,
  states: [
    { id: 1, name: longName, color: '#efad75', series: points.map((point) => point.turnNumber === 32 ? { ...point, armyPoints: null } : point) },
    { id: 2, name: 'Republika Jug', color: '#80c6b2', series: points },
    { id: 3, name: 'Država bez snimaka', series: [] },
    { id: 4, name: 'Sačuvana država', series: points }
  ],
  armies: [], categories: [], nationalities: []
};

async function open(search) {
  const submit = holdFetch();
  const view = await mount(React.createElement(Routes, null, React.createElement(Route, {
    path: '/simulations/:simulationId/statistics', element: React.createElement(Page)
  })), { path: `/simulations/644/statistics${search}` });
  await submit('GET', '/simulations/644/statistics', { data: record });
  return view;
}

const params = (view) => new URLSearchParams(view.location.search);
const comparison = (view) => view.container.querySelector('.ks-statistics-comparison');
const tableRows = (view) => comparison(view).querySelector('tbody').querySelectorAll('tr');

test('grafikon prikazuje prekid i tri različita podatka, a fokus naglašava odgovarajuću seriju', async () => {
  const view = await open('?tab=states&metric=armyPoints&compare=1,2,3');
  const chart = comparison(view).querySelector('.stats-chart');
  const legend = comparison(view).querySelector('.stats-legend');
  const polylines = chart.querySelectorAll('polyline');
  assert.equal(polylines.length, 3);
  assert.equal(new Set(polylines.map((line) => line.getAttribute('stroke-dasharray'))).size, 2);
  chart.focus();
  await press('Home');
  assert.match(legend.textContent, /Izabrani potez: 1 ·/);
  assert.match(legend.textContent, new RegExp(`${longName}0`));
  assert.match(legend.textContent, /Država bez snimakaNema serije/);
  const highlight = legend.querySelectorAll('button')[1];
  highlight.focus();
  await press('Enter');
  assert.equal(highlight.getAttribute('aria-pressed'), 'true');
  assert.equal(chart.querySelectorAll('.ks-series-dim').length, 2);
  highlight.focus();
  await press('Enter');
  assert.equal(chart.querySelectorAll('.ks-series-dim').length, 0);
  await view.unmount();
});

test('period i tabela ostaju u adresi uz poređenje i čuvaju iste brojke kao ulazne serije', async () => {
  writeSavedStateIds(644, [4]);
  const view = await open('?tab=states&metric=armyPoints&compare=1,2,3,999&view=table');
  const context = comparison(view).querySelector('.ks-statistics-context');
  assert.match(context.textContent, /Poeni vojske.*Potezi 1–36.*poena/);
  const oldest = tableRows(view).at(-1);
  assert.deepEqual(oldest.querySelectorAll('td').map((cell) => cell.textContent), ['0', '0', 'Nema serije']);
  const row32 = tableRows(view).find((row) => row.querySelector('th').textContent.startsWith('32 ·'));
  assert.deepEqual(row32.querySelectorAll('td').map((cell) => cell.textContent), ['Nedostupno', '320', 'Nema serije']);
  assert.match(comparison(view).querySelector('thead').textContent, new RegExp(longName));
  await click(findButton(view.container, '6 poteza'));
  assert.equal(tableRows(view).length, 6);
  assert.equal(params(view).get('period'), '6');
  assert.equal(params(view).get('view'), 'table');
  assert.equal(params(view).get('compare'), '1,2,3,999');
  assert.deepEqual(readSavedStateIds(644), [4]);
  const search = view.location.search;
  await view.unmount();

  const reopened = await open(search);
  assert.equal(tableRows(reopened).length, 6);
  await click(findButton(reopened.container, 'Nijedna'));
  assert.equal(params(reopened).get('compare'), 'none');
  assert.match(comparison(reopened).textContent, /Izaberi bar jednu državu/);
  await reopened.unmount();
});
