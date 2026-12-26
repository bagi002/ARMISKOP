import test from 'node:test';
import assert from 'node:assert/strict';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1402: privremena debug oznaka stranice ispod menija pauze.
const { default: PauseMenu } = loadFrontendModule(
  new URL('../../../frontend/src/components/shell/PauseMenu.jsx', import.meta.url).pathname
);

test('meni pauze na dnu prikazuje oznaku stranice i dugme Kopiraj', () => {
  const html = renderInRouter(React.createElement(PauseMenu, {
    onResume() {},
    pageContext: { pagePath: '/simulations/12/states/4?tab=economy', simulationId: 12 }
  }));
  assert.match(html, /value="\/simulations\/12\/states\/4\?tab=economy"/);
  assert.match(html, /Kopiraj/);
  assert.ok(html.indexOf('Oznaka stranice') > html.indexOf('Glavni meni'));
});

test('bez zapamćene stranice nema oznake', () => {
  const html = renderInRouter(React.createElement(PauseMenu, { onResume() {}, pageContext: null }));
  assert.doesNotMatch(html, /Oznaka stranice/);
});
