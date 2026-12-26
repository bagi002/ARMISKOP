import test from 'node:test';
import assert from 'node:assert/strict';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { capturePauseContext, FEEDBACK_TYPES } from '../../../frontend/src/utils/feedbackUi.js';

// REQ-SW-636: pamcenje stranice i forma Podrska u meniju pauze.

test('capturePauseContext pamti putanju, query i simulationId', () => {
  assert.deepEqual(capturePauseContext('/simulations/12/states/4', '?tab=economy', '2026-11-21T10:00:00.000Z'), {
    pagePath: '/simulations/12/states/4?tab=economy',
    simulationId: 12,
    openedAt: '2026-11-21T10:00:00.000Z'
  });
  assert.equal(capturePauseContext('/simulations').simulationId, null);
  assert.deepEqual(FEEDBACK_TYPES.map((item) => item.key), ['bug', 'improvement', 'suggestion']);
});

test('PauseMenu ima stavku Podrska', () => {
  const { default: PauseMenu } = loadFrontendModule(
    new URL('../../../frontend/src/components/shell/PauseMenu.jsx', import.meta.url).pathname
  );
  const html = renderInRouter(
    React.createElement(PauseMenu, {
      onResume() {},
      pageContext: { pagePath: '/simulations/1/map', simulationId: 1 }
    })
  );
  assert.match(html, /Podrška/);
  assert.match(html, /Bug, unapređenje ili predlog/);
  assert.match(html, /Pauza/);
});

test('PauseFeedbackForm prikazuje zapamtenu stranicu i polja', () => {
  const { default: PauseFeedbackForm } = loadFrontendModule(
    new URL('../../../frontend/src/components/shell/PauseFeedbackForm.jsx', import.meta.url).pathname
  );
  const html = renderInRouter(
    React.createElement(PauseFeedbackForm, {
      pageContext: { pagePath: '/simulations/5/wars', simulationId: 5 },
      onBack() {}
    })
  );
  assert.match(html, /\/simulations\/5\/wars/);
  assert.match(html, /Naslov/);
  assert.match(html, /Opis problema/);
  assert.match(html, /Predlog rješenja/);
  assert.match(html, /name="feedback-type"/);
});
