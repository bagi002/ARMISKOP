import assert from 'node:assert/strict';
import test from 'node:test';
import { all, buildWarScenario, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

const { catchUpAiTurnPhases, runAiTurnPhases } = await import('../../src/services/aiTurnPhasesService.js');

// REQ-SW-723: prekinut obracun (AI faze nisu dovrsene) se nadoknadjuje prije sledeceg poteza.
test('AI faze prekinutog poteza se dovrse, a odradjeni potez se ne ponavlja', async () => {
  const { simulationId } = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const read = async () => (await all('SELECT turn_number, ai_phases_turn FROM simulations WHERE id = ?;', [simulationId]))[0];
  assert.equal(await catchUpAiTurnPhases(simulationId), false, 'nova partija (NULL) se ne nadoknadjuje');
  await runAiTurnPhases(simulationId);
  const done = await read();
  assert.equal(done.ai_phases_turn, done.turn_number);
  assert.equal(await catchUpAiTurnPhases(simulationId), false);
  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [simulationId]);
  assert.equal(await catchUpAiTurnPhases(simulationId), true, 'osnovni obracun upisan, AI faze nisu');
  const after = await read();
  assert.equal(after.ai_phases_turn, after.turn_number);
});

test.after(removeTemporaryDatabase);
