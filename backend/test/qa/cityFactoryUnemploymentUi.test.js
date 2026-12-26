import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// Issue #792 (REQ-SW-1324): nezaposlenost grada se vidi na kartici Fabrike, i uz ulaganje i uz gradnju nove fabrike.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const CityFactoriesTab = load('components/city/CityFactoriesTab.jsx').default;
const { NEW_ITEM } = load('hooks/useCityPageSelection.js');
const { summarizeCityFactories } = load('utils/cityFactoryPanelUi.js');
const { Route, Routes } = requireFrontend('react-router-dom');
const h = React.createElement;

const factory = {
  id: 5, name: 'Fabrika Sever', level: 3, workers: 600, capacity: 1000, baseCapacity: 1000, staffingPercent: 60,
  profit: 6000, plannedProfit: 10000, xp: 1200, xpIntoLevel: 900, xpForNextLevel: 2000, xpDecay: 50, dropsNextTurn: false
};
const city = {
  id: 9, name: 'Novi Grad', factories: [factory], employed: 600, unemployed: 2400, unemploymentPercent: 80,
  jobCapacity: 1000, projectedFactoryIncome: 6000, factoryXpDecay: 50
};
const costs = { factoryBuildCost: 50000, factoryInvestCost: 10000, factoryXpPerInvestment: 100 };

async function renderTab(selectedId) {
  const tab = h(CityFactoriesTab, {
    desk: true, city, costs, fund: { label: 'Budžet: Industrija', amount: 900000, href: null }, isPayerOwner: true, busyAction: '', suggestedName: 'Fabrika 2', selectedId,
    onSelect() {}, onBuild() {}, onInvest() {}, onRename() {}
  });
  return mount(h(Routes, null, h(Route, { path: '/simulations/:simulationId/cities/:cityId', element: tab })),
    { path: '/simulations/4/cities/9?tab=factories' });
}

test('zbir fabrika nosi nezaposlenost grada; bez podatka nula, ne NaN', () => {
  const summary = summarizeCityFactories(city);
  assert.equal(summary.unemploymentPercent, 80);
  assert.equal(summary.unemployed, 2400);
  const empty = summarizeCityFactories({ factories: [] });
  assert.equal(empty.unemploymentPercent, 0);
  assert.equal(empty.unemployed, 0);
});

for (const [label, selectedId] of [['uz ulaganje u fabriku', '5'], ['uz gradnju nove fabrike', NEW_ITEM]]) {
  test(`kartica Fabrike prikazuje nezaposlenost grada ${label}`, async (t) => {
    const view = await renderTab(selectedId);
    t.after(() => view.unmount());
    const cell = view.container.querySelector('.city-factory-unemployment');
    assert.ok(cell, 'nezaposlenost je u zbirnoj traci iznad liste i detalja');
    assert.match(cell.textContent, /Nezaposlenost u gradu/);
    assert.match(cell.textContent, /80,0%/);
    assert.match(cell.textContent, /2\.400 bez posla/);
    assert.ok(cell.querySelector('.negative'), 'visoka nezaposlenost je istaknuta');
    assert.ok(cell.querySelector('strong'), 'procenat je glavni broj, ne sitni tekst');
  });
}

test('zaglavlje grada na Komandnom stolu drži nezaposlenost uz kasu na svakoj kartici', async (t) => {
  const CityHeader = load('components/CityHeader.jsx').default;
  const view = await mount(h(CityHeader, {
    simulationId: '4', simulationName: 'Proba', desk: true, budget: { label: 'Kasa', amount: 900000 },
    city: { id: 9, name: 'Novi Grad', stateId: 1, stateName: 'Srbija', unemploymentPercent: 80, unemployed: 2400, population: 3000, factories: [] }
  }), { path: '/simulations/4/cities/9?tab=factories' });
  t.after(() => view.unmount());
  const head = view.container.querySelector('.ks-city-unemployment');
  assert.ok(head, 'nezaposlenost je u stalnom zaglavlju grada');
  assert.match(head.textContent, /Nezaposlenost/);
  assert.match(head.textContent, /80,0%/);
  assert.match(head.textContent, /2\.400 bez posla/);
  assert.match(head.getAttribute('class'), /tone-red/, 'visoka nezaposlenost je istaknuta i u zaglavlju');
});
