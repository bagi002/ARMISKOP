import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeMandateParams } from '../../../shared/government/index.js';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { EDUCATION_HANDLERS } = await import('../../src/services/education/educationFocusHandler.js');

test('Savezni ministar usmjerava univerzitete clanica i prestaje nakon izlaska clanice', async () => {
  const { simulationId, id } = await createWorld();
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 1;', [id.M]);
  const universityId = await insertUniversity(simulationId, city.id, {
    name: 'Univerzitet clanice', skillWeights: { rationalization: 10 }, turnNumber: 0
  });
  const { plan } = EDUCATION_HANDLERS['education.focus'];
  const params = normalizeMandateParams('education.focus', { changeThreshold: 1 });
  const confederation = { simulationId, stateId: id.K };
  const member = { simulationId, stateId: id.M };

  const federalPlan = await plan(confederation, params);
  assert.deepEqual(federalPlan.actions.map((action) => action.universityId), [universityId]);
  assert.deepEqual((await plan(member, params)).actions.map((action) => action.universityId), [universityId]);

  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [id.M]);
  assert.deepEqual((await plan(confederation, params)).actions, []);
  assert.deepEqual((await plan(member, params)).actions.map((action) => action.universityId), [universityId]);
});
