import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, click, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1220 (Issue #593): kartice direktive ministra i marketa imaju panele, a direktiva strelice i sačuvan unos.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const MinistryManagementSection = load('components/government/directive/MinistryManagementSection.jsx').default;
const SimulationMarketView = load('components/SimulationMarketView.jsx').default;
const { normalizeMinistryDirective } = load('utils/governmentEngine.js');

const tabsOf = (container) => container.querySelectorAll('[role="tab"]');
const panelOf = (container, tab) => container.querySelector(`[id="${tab.getAttribute('aria-controls')}"]`);

test('direktiva: svaka kartica ima panel, strelica mijenja karticu, a paneli ostaju montirani', async (t) => {
  const answer = holdFetch();
  const view = await mount(React.createElement(MinistryManagementSection, {
    simulationId: '4', stateId: 1, ministry: 'industry', canEdit: true, refreshKey: 0
  }));
  t.after(view.unmount);
  const directive = normalizeMinistryDirective('industry', { enabled: true });
  await answer('GET', '/states/1/government/directives/industry', {
    data: { directive, input: { cities: [], factories: [], pot: 0, potNow: 0, potIncoming: 0 }, reports: [], minister: null }
  });
  const tabs = tabsOf(view.container);
  assert.deepEqual(tabs.map((tab) => tab.textContent.replace(/[\d/%]+$/, '')), ['Pregled', 'Ciljevi', 'Novac', 'Gradovi']);
  const panels = tabs.map((tab) => panelOf(view.container, tab));
  assert.ok(panels.every((panel) => panel && panel.getAttribute('role') === 'tabpanel'), 'svaka kartica ima panel');
  assert.ok(panels.every((panel) => panel.textContent.length > 0), 'svi paneli su montirani');
  const citiesPanel = panels[3].firstChild;

  await click(tabs[0]);
  await press('ArrowRight');
  assertSameNode(globalThis.document.activeElement, tabs[1], 'fokus prati strelicu');
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true');
  assert.ok(panels[0].getAttribute('hidden') !== null, 'Pregled je skriven');
  assert.equal(panels[1].getAttribute('hidden'), null);
  await press('End');
  assert.equal(tabs[3].getAttribute('aria-selected'), 'true');
  assertSameNode(panels[3].firstChild, citiesPanel, 'panel Gradovi nije ponovo napravljen');
});

test('market: aria-controls svake kartice pokazuje na postojeći panel', () => {
  const market = { offersData: null, overview: null, timeline: [], companies: [], negotiations: [], isLoading: true, error: '', reload() {} };
  const html = renderInRouter(React.createElement(SimulationMarketView, {
    simulationId: '4', simulation: { armies: [] }, market, buyers: [], buyerStateId: '', activeTab: 'offers', modal: {},
    onBuyerChange() {}, onTabChange() {}, onRequestOffer() {}, onOpenNegotiation() {}, onCloseModal() {}, onChanged() {}
  }));
  const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(controls.length, 6);
  for (const id of controls) assert.ok(html.includes(`id="${id}" role="tabpanel"`), `panel ${id} postoji`);
});
