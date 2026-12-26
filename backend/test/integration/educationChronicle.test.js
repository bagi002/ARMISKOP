import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';

const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const universityActions = await import('../../src/services/education/universityActionService.js');
const { listEducationChronicleEvents } = await import('../../src/repositories/simulationChronicleEducationEventsRepository.js');
const { renderChronicleStory } = await import('../../src/chronicle/chronicleTemplates.js');
const economy = await import('../../../shared/economy/index.js');

test('hronika: novi univerzitet, diplomac generacije i odliv mozgova postaju vesti', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  await setStateBudget(severId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  const record = await universityActions.buildCityUniversity(simulationId, capital.id, {});
  await run('UPDATE simulation_universities SET xp = ? WHERE id = ?;', [economy.resolveFactoryLevelThreshold(20), record.universities[0].id]);

  await executeSimulationNextTurn(simulationId);
  const turn = Number((await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]))[0].turn_number);
  await run('UPDATE simulation_education_turns SET emigrants = 4 WHERE simulation_id = ? AND state_id = ?;', [simulationId, severId]);

  const events = await listEducationChronicleEvents(simulationId, turn);
  const types = events.map((event) => event.type);
  assert.ok(types.includes('engineer_best_graduate'));
  assert.ok(types.includes('university_founded'));
  assert.ok(types.includes('brain_drain'));

  events.forEach((event) => {
    const story = renderChronicleStory(event, simulationId, turn);
    assert.ok(story.title.length > 0);
    assert.ok(story.links.length > 0);
  });
  const best = events.find((event) => event.type === 'engineer_best_graduate');
  assert.equal(best.payload.state.id, severId);
  assert.ok(renderChronicleStory(best, simulationId, turn).links.some((link) => link.kind === 'engineer'));
});
