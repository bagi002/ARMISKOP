import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWarScenario,
  createStandardBattle,
  executeSimulationNextTurn,
  removeTemporaryDatabase,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

const { generateChronicleEdition } = await import('../../src/services/chronicle/simulationChronicleService.js');

test('hronika: izvestaj sa bojista i stanje u ratu posle odigranog kruga', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  await executeSimulationNextTurn(scenario.simulationId);

  const edition = await generateChronicleEdition(scenario.simulationId);
  const frontline = edition.content.frontline;
  const battleStory = frontline.find((story) => story.type === 'battle_report' || story.type === 'battle_end');
  const warStory = frontline.find((story) => ['war_report', 'war_end', 'peace'].includes(story.type));

  assert.ok(battleStory, 'postoji vest sa bojista');
  assert.match(battleStory.body, /krug|Bitka/);
  assert.match(battleStory.body, /Gubici|gubitke/);
  assert.ok(battleStory.details.length > 0);
  assert.ok(warStory, 'postoji pregled stanja u ratu');
  assert.match(warStory.body, /Rat traje/);
  assert.ok(warStory.details.some((detail) => detail.startsWith('Teritorijalni bilans')));
});

test.after(removeTemporaryDatabase);
