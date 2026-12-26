import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveUnSection, resolveUnTab, unNavigationSearch } from '../../../frontend/src/utils/unNavigationUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

test('UN adresa prihvata samo postojeće sekcije i zadržava filtere arhive', () => {
  const current = new URLSearchParams('tab=resolutions&section=archive&archiveQuery=mandat');
  const next = unNavigationSearch(current, 'assembly', 'members');
  assert.equal(resolveUnTab(next.get('tab')), 'assembly');
  assert.equal(resolveUnSection('assembly', next.get('section'), 'admission'), 'members');
  assert.equal(resolveUnSection('assembly', 'archive', 'admission'), 'admission');
  assert.equal(next.get('archiveQuery'), 'mandat');
  assert.equal(resolveUnTab('constructor'), 'overview');
  assert.equal(unNavigationSearch(next, 'overview').has('section'), false);
});

test('direktan link na praznu arhivu renderuje aktivni tab i pripadajući panel', () => {
  const UnView = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/SimulationUnView.jsx', import.meta.url))).default;
  const simulation = { name: 'Proba', unOrganization: { resolutions: [], memberStates: [], membershipRequests: [], majorityThreshold: 1 } };
  const html = renderInRouter(React.createElement(UnView, { simulation, simulationId: 1, unActions: {} }),
    '/simulations/1/un?tab=resolutions&section=archive');
  const activeTab = html.match(/role="tab" id="([^"]+-tab-archive)" aria-controls="([^"]+)"[^>]*aria-selected="true"/);
  assert.ok(activeTab);
  assert.ok(html.includes(`id="${activeTab[2]}" role="tabpanel" aria-labelledby="${activeTab[1]}" tabindex="0"`));
  assert.match(html, /Arhiva je prazna/);
});
