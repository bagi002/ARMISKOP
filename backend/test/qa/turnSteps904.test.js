import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildWarScenario, removeTemporaryDatabase, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1454 (Issue #904): igrač vidi koja grupa odluka se obrađuje, redom kojim ih server izvršava.
const { runAiTurnPhases } = await import('../../src/services/aiTurnPhasesService.js');
const { readTurnActivity, runTurnExclusive } = await import('../../src/services/simulationTurnGuard.js');
const { DECISION_STEPS, LONG_TURN_TEXT, TURN_PHASES } = await import('../../../frontend/src/utils/turnProcessingUi.js');
const { TurnProcessingScreen } = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/shell/TurnProcessingOverlay.jsx', import.meta.url)));

test('server javlja korake redom prikaza, a poruka nosi samo naziv grupe', async () => {
  const { simulationId } = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const seen = [];
  await runTurnExclusive(simulationId, null, (report) => runAiTurnPhases(simulationId, (...args) => { report(...args); seen.push(args); }));
  assert.deepEqual(seen, [...DECISION_STEPS.map(({ key }) => ['decisions', key]), ['chronicle']]);
  assert.deepEqual([...new Set(seen.map(([phase]) => phase))], TURN_PHASES.slice(1).map(({ key }) => key));
});

test('stanje partije nosi korak samo dok traju odluke', async () => {
  const { simulationId } = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await runTurnExclusive(simulationId, null, async (report) => {
    assert.equal((await readTurnActivity(simulationId)).processingStep, null);
    report('decisions', 'army');
    assert.equal((await readTurnActivity(simulationId)).processingStep, 'army');
    report('chronicle');
    assert.equal((await readTurnActivity(simulationId)).processingStep, null);
  });
  assert.equal((await readTurnActivity(simulationId)).processingStep, null);
});

test('korak je vidljiv, a čitač ekrana ga ne izgovara', () => {
  const show = (phase, step) => renderInRouter(React.createElement(TurnProcessingScreen, { turnNumber: 5, phase, step }));
  const html = show('decisions', 'army');
  assert.match(html, /<div class="gs-turn-step" aria-hidden="true"><p>Odluke (<!-- -->)?3(<!-- -->)? od (<!-- -->)?4(<!-- -->)?: <strong>odbrana i generali<\/strong>/);
  assert.doesNotMatch(html, /aria-live|role="status"/);
  for (const [phase, step] of [['decisions', undefined], ['decisions', 'nepoznat'], ['calculation', 'army'], ['chronicle', null]]) {
    assert.doesNotMatch(show(phase, step), /Odluke \d|Odluke <!--/);
  }
});

test('poslije deset sekundi stoji napomena da obrada traje duže', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const view = await mount(React.createElement(TurnProcessingScreen, { turnNumber: 5, phase: 'decisions', step: 'companies' }));
  t.after(() => view.unmount?.());
  const root = document.body;
  await React.act(async () => t.mock.timers.tick(9000));
  assert.ok(!root.textContent.includes(LONG_TURN_TEXT));
  await React.act(async () => t.mock.timers.tick(1500));
  assert.ok(root.textContent.includes(LONG_TURN_TEXT));
});

test.after(removeTemporaryDatabase);
