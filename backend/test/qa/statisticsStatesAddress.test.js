import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, click, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { requireFrontend } from '../helpers/frontendRenderHarness.js';

// Kartice Države i Vojska po kategorijama (REQ-SW-1080, #568, #757): pokazatelj i država za prikaz po kategorijama žive u adresi.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const { Route, Routes } = requireFrontend('react-router-dom');
const Page = load('pages/SimulationStatisticsPage.jsx').default;
const { readSavedStateIds, writeSavedStateIds } = load('utils/statisticsStatesSelectionUi.js');

const state = (id, name, armyPoints) => ({
  id, name, color: '#3987e5', isConfederation: false,
  series: [{ turnNumber: 1, armyPoints, budget: 10 * id, categories: { tanks: { points: 1000 + id, quantity: 1 } }, nationalities: [] }]
});
const RECORD = {
  simulation: { name: 'Partija' }, turns: [{ turnNumber: 1, month: 1, year: 1990 }], categories: [{ key: 'tanks', label: 'Tenkovi' }], nationalities: [], armies: [],
  states: [state(1, 'Alfa', 10), state(2, 'Beta', 90), state(3, 'Gama', 50)]
};
const PATH = '/simulations/7/statistics';

async function open(search) {
  const answer = holdFetch();
  const element = React.createElement(Routes, null, React.createElement(Route, { path: '/simulations/:simulationId/statistics', element: React.createElement(Page) }));
  const view = await mount(element, { path: `${PATH}${search}` });
  await answer('GET', '/simulations/7/statistics', { data: RECORD });
  return view;
}
const params = (view) => new URLSearchParams(view.location.search);
const focusSelect = (view) => view.container.querySelectorAll('select').at(-1);
// Prikaz po kategorijama nosi 1000 + ID države, pa se vidi čije podatke crta.
const showsCategoriesOf = (view, id) => view.container.querySelectorAll('.stats-card').at(-1).textContent.replace(/\D/g, '').includes(String(1000 + id));
const metricSelect = (view) => view.container.querySelector('.ks-statistics-question').querySelector('select');
const activeMetric = (view) => view.container.querySelector('.ks-statistics-context').querySelector('h3').textContent;

async function choose(select, id) {
  await React.act(async () => {
    // Mali DOM ne čita ugniježđene <option> elemente unutar <optgroup>.
    Object.defineProperty(select, 'value', { configurable: true, writable: true, value: String(id) });
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

test('promjena pokazatelja ostaje u adresi, a ista adresa otvara isti prikaz bez izmjene liste država', async () => {
  writeSavedStateIds(7, [2]);
  const view = await open('?tab=states&metric=armyPoints&period=12');
  await choose(metricSelect(view), 'budget');
  assert.equal(params(view).get('metric'), 'budget');
  assert.equal(params(view).get('period'), '12');
  const { search } = view.location;
  await view.unmount();

  const reopened = await open(search);
  assert.equal(activeMetric(reopened), 'Stanje kase');
  assert.deepEqual(readSavedStateIds(7), [2]);
  await reopened.unmount();
});

test('kartica Države nema vojsku po kategorijama; ona je na svojoj kartici sa državom u adresi (Issue #757)', async () => {
  writeSavedStateIds(7, [2]);
  const states = await open('?tab=states');
  assert.doesNotMatch(states.container.textContent, /Vojska države po kategorijama/);
  const tabs = states.container.querySelectorAll('[role="tab"]').map((tab) => tab.textContent);
  assert.ok(tabs.includes('Vojska po kategorijama'), tabs.join(', '));
  await click(states.container.querySelectorAll('[role="tab"]').find((tab) => tab.textContent === 'Vojska po kategorijama'));
  assert.equal(params(states).get('tab'), 'categories');
  assert.ok(showsCategoriesOf(states, 2), 'bez izabrane države prikazuje najjaču');
  await states.unmount();

  const view = await open('?tab=categories&state=1&period=12');
  assert.ok(showsCategoriesOf(view, 1));
  await choose(focusSelect(view), 3);
  assert.equal(params(view).get('state'), '3');
  assert.equal(params(view).get('period'), '12');
  const { search } = view.location;
  await view.unmount();

  const reopened = await open(search);
  assert.ok(showsCategoriesOf(reopened, 3));
  await reopened.unmount();
});

test('nepoznat pokazatelj i izbačena država daju poene vojske i najjaču državu, a lista ne dobija nepostojeći ID', async () => {
  writeSavedStateIds(7, []);
  const view = await open('?tab=states&state=99&metric=nema');
  assert.equal(activeMetric(view), 'Poeni vojske');
  assert.deepEqual(view.container.querySelector('.stats-legend').querySelectorAll('button').map((button) => button.textContent.match(/Alfa|Beta|Gama/)[0]), ['Alfa', 'Beta', 'Gama']);
  assert.equal(readSavedStateIds(7), null, 'početni izbor se ne čuva kao igračev (REQ-SW-1459)');
  await view.unmount();
  const categories = await open('?tab=categories&state=99');
  assert.ok(showsCategoriesOf(categories, 2));
  await categories.unmount();
});

test('izdvajanja za vojsku su pokazatelj grupe Vojska sa istorijom, a stara adresa Izdvajanja vodi na njih (REQ-SW-1294)', async () => {
  const view = await open('?tab=military&period=12');
  assert.equal(params(view).get('tab'), 'states');
  assert.equal(params(view).get('metric'), 'militaryGdpShare');
  assert.equal(params(view).get('period'), '12');
  assert.equal(activeMetric(view), 'Izdvajanja za vojsku (% BDP-a)');
  assert.ok(view.container.querySelector('.stats-period'), 'period i istorija važe kao za ostale pokazatelje');
  const tabs = [...view.container.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
  assert.equal(tabs.some((label) => label.startsWith('Izdvajanja')), false, 'posebne kartice Izdvajanja više nema');

  await choose(metricSelect(view), 'militarySpendingYear');
  assert.equal(params(view).get('metric'), 'militarySpendingYear');
  assert.equal(activeMetric(view), 'Izdvajanja za vojsku (12 mjeseci)');
  await view.unmount();
});

test('Statistika nema karticu Pregled: bez kartice i sa starom adresom ?tab=overview otvara Države (Issue #758)', async () => {
  for (const search of ['', '?tab=overview']) {
    const view = await open(search);
    const tabs = view.container.querySelectorAll('[role="tab"]').map((tab) => tab.textContent);
    assert.equal(tabs.some((label) => label.startsWith('Pregled')), false, tabs.join(', '));
    assert.equal(tabs[0].startsWith('Države'), true, tabs.join(', '));
    assert.ok(view.container.querySelector('.ks-statistics-question'), 'otvorena je kartica Države sa izborom pokazatelja');
    assert.doesNotMatch(view.container.textContent, /Ko vodi|Rang lista država/);
    await view.unmount();
  }
});
