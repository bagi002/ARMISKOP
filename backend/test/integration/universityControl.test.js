import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeMandateParams } from '../../../shared/government/index.js';
import {
  GUIDED_WEIGHT_TOLERANCE,
  buildConcessionCounterForTest,
  clampToGuidance,
  grantUniversityControl,
  normalizeMemberRules
} from '../helpers/universityControlTestImports.js';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { insertUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { EDUCATION_HANDLERS } = await import('../../src/services/education/educationFocusHandler.js');
const { findMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { updateConfederationRulesRecord } = await import('../../src/services/confederation/confederationRulesService.js');

test('Smjernice KF drze tezine u granici odstupanja (#248)', () => {
  const clamped = clampToGuidance({ a: 10, b: 0, c: 5 }, { a: 2, b: 8, c: 5 });
  assert.deepEqual(clamped, { a: 2 + GUIDED_WEIGHT_TOLERANCE, b: 8 - GUIDED_WEIGHT_TOLERANCE, c: 5 });
});

test('KF ustupa autonomiju univerziteta najvise jedan stepen po pregovoru (#248)', () => {
  assert.equal(grantUniversityControl('autonomous', 'federal'), 'guided');
  assert.equal(grantUniversityControl('autonomous', 'guided'), 'autonomous');
  assert.equal(grantUniversityControl('federal', 'autonomous'), 'federal');
  assert.equal(grantUniversityControl(undefined, 'autonomous'), 'autonomous');
  const counter = buildConcessionCounterForTest({ rules: { unAllowed: true, armyAllowed: true, armyLimit: null, universityControl: 'autonomous' } },
    { currentRules: { unAllowed: true, armyAllowed: true, armyLimit: null, universityControl: 'federal' } });
  assert.equal(counter.rules.universityControl, 'guided');
  assert.equal(normalizeMemberRules({ universityControl: 'x' }).error !== undefined, true);
  assert.equal(normalizeMemberRules({}).rules.universityControl, undefined);
});

test('Ministri obrazovanja KF i republike postuju pravilo univerziteta (#248)', async () => {
  const { simulationId, id } = await createWorld();
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 1;', [id.M]);
  const universityId = await insertUniversity(simulationId, city.id, {
    name: 'Univerzitet republike', skillWeights: { rationalization: 10 }, turnNumber: 0
  });
  const { plan } = EDUCATION_HANDLERS['education.focus'];
  const params = normalizeMandateParams('education.focus', { changeThreshold: 1 });
  const confederation = { simulationId, stateId: id.K };
  const member = { simulationId, stateId: id.M };
  const ids = (result) => result.actions.map((action) => action.universityId);

  assert.equal((await findMemberRules(simulationId, id.M)).universityControl, 'guided');
  const guided = await plan(confederation, params);
  assert.ok(guided.actions.every((action) => action.reason.includes('smjernice KF')));
  assert.deepEqual(ids(await plan(member, params)), [universityId]);

  await updateConfederationRulesRecord(simulationId, id.K, { members: [{ stateId: id.M, universityControl: 'autonomous' }] });
  assert.deepEqual(ids(await plan(confederation, params)), []);
  assert.deepEqual(ids(await plan(member, params)), [universityId]);

  await updateConfederationRulesRecord(simulationId, id.K, { members: [{ stateId: id.M, universityControl: 'federal' }] });
  assert.deepEqual(ids(await plan(confederation, params)), [universityId]);
  assert.deepEqual(ids(await plan(member, params)), []);

  // Cuvanje ostalih pravila bez polja ne mijenja upravljanje univerzitetima.
  await updateConfederationRulesRecord(simulationId, id.K, { members: [{ stateId: id.M, unAllowed: false }] });
  assert.equal((await findMemberRules(simulationId, id.M)).universityControl, 'federal');
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [id.M]);
  assert.deepEqual(ids(await plan(member, params)), [universityId]);
});

test('Stranica grada republike dobija smjernice KF samo pod "guided" (#252)', async () => {
  const { loadUniversityGuidance } = await import('../../src/services/education/educationTargetService.js');
  const { resolveGuidanceBounds, fitToGuidance } = await import('../../../frontend/src/utils/universityControlUi.js');
  const { simulationId, id } = await createWorld();
  const guidance = await loadUniversityGuidance(simulationId, id.M);
  assert.equal(guidance.tolerance, 3);
  const bounds = resolveGuidanceBounds(guidance, 10);
  Object.entries(guidance.target).forEach(([key, goal]) => {
    assert.equal(bounds[key].min, Math.max(0, goal - 3));
    assert.equal(bounds[key].max, Math.min(10, goal + 3));
  });
  const fitted = fitToGuidance({ rationalization: 10 }, guidance);
  Object.entries(bounds).forEach(([key, range]) => assert.ok(fitted[key] >= range.min && fitted[key] <= range.max));
  assert.equal(await loadUniversityGuidance(simulationId, id.K), null);
  await updateConfederationRulesRecord(simulationId, id.K, { members: [{ stateId: id.M, universityControl: 'autonomous' }] });
  assert.equal(await loadUniversityGuidance(simulationId, id.M), null);
});
