import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeMandateParams } from '../../../shared/government/index.js';
import { ENGINEER_SKILLS } from '../../../shared/education/index.js';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

// REQ-SW-1505 (Issue #1133): AI republika pod smjernicama KF ostaje u granici ±3 od onoga što je KF zadala.
const { insertUniversity, findCityUniversity } = await import('../../src/repositories/simulationUniversityRepository.js');
const { saveMandateOptionRow } = await import('../../src/repositories/government/mandateRepository.js');
const { EDUCATION_HANDLERS } = await import('../../src/services/education/educationFocusHandler.js');
const { loadUniversityGuidance } = await import('../../src/services/education/educationTargetService.js');
const { updateCityUniversity } = await import('../../src/services/education/universityActionService.js');
const { getStateUniversityFocus, saveStateUniversityFocus } = await import('../../src/services/education/universityFocusService.js');
const { updateConfederationRulesRecord } = await import('../../src/services/confederation/confederationRulesService.js');

const focus = EDUCATION_HANDLERS['education.focus'];
const weights = (values) => Object.fromEntries(ENGINEER_SKILLS.map(({ key }, index) => [key, values[index]]));
// Suprotno od onoga što ministar republike sam računa: racionalizacija visoko, ostalo nula.
const KF_CHOICE = Object.fromEntries(ENGINEER_SKILLS.map(({ key }) => [key, key === 'rationalization' ? 10 : 0]));

async function createMember() {
  const { simulationId, id } = await createWorld();
  const [city] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY id LIMIT 1;', [id.M]);
  const add = (name) => insertUniversity(simulationId, city.id, { name, skillWeights: weights([5, 5, 5, 5]), turnNumber: 0 });
  const read = async (universityId) => (await findCityUniversity(city.id, universityId)).skillWeights;
  const runMinister = async (stateId, params = {}) => {
    const plan = await focus.plan({ simulationId, stateId }, normalizeMandateParams('education.focus', params));
    const report = { done: [], failed: [], skipped: [] };
    await focus.execute({ simulationId, plan, report });
    return plan;
  };
  return { simulationId, id, cityId: city.id, add, read, runMinister };
}

function assertWithin(current, target, tolerance = 3) {
  for (const { key } of ENGINEER_SKILLS) assert.ok(Math.abs(current[key] - target[key]) <= tolerance, `${key}: ${current[key]} od ${target[key]}`);
}

test('AI ministar republike ostaje u granici smjernice koju je igrač KF zadao univerzitetu', async () => {
  const world = await createMember();
  const guided = await world.add('Zadat');
  const free = await world.add('Nezadat');
  await updateCityUniversity(world.simulationId, world.cityId, guided, { payer: 'confederation', skillWeights: KF_CHOICE });

  const { target, targets } = await loadUniversityGuidance(world.simulationId, world.id.M);
  assert.deepEqual(targets, { [guided]: KF_CHOICE });
  for (let turn = 0; turn < 3; turn += 1) {
    await world.runMinister(world.id.M);
    assertWithin(await world.read(guided), KF_CHOICE);
    assertWithin(await world.read(free), target);
  }
  // Republika i dalje sama bira unutar opsega, pa nije samo prepisala smjernicu.
  assert.notDeepEqual(await world.read(guided), KF_CHOICE);
});

test('odstupanje van opsega se ispravlja i kad je manje od praga izmjene', async () => {
  const world = await createMember();
  const university = await world.add('Prag');
  await updateCityUniversity(world.simulationId, world.cityId, university, { payer: 'confederation', skillWeights: KF_CHOICE });
  await run('UPDATE simulation_universities SET skill_weights = ? WHERE id = ?;', [JSON.stringify({ ...KF_CHOICE, rationalization: 6 }), university]);
  const plan = await world.runMinister(world.id.M, { changeThreshold: 10 });
  assert.equal(plan.actions.length, 1);
  assert.match(plan.actions[0].reason, /smjernice KF/);
  assertWithin(await world.read(university), KF_CHOICE);
});

test('smjernica sa ekrana Narod važi za članicu, a uključen ministar KF je zamjenjuje svojom', async () => {
  const world = await createMember();
  const university = await world.add('Narod');
  await saveStateUniversityFocus(world.simulationId, world.id.K, { universityIds: [university], skillWeights: KF_CHOICE });
  assert.equal((await getStateUniversityFocus(world.simulationId, world.id.K)).universities.find(({ id }) => id === university).isGuided, true);
  await world.runMinister(world.id.M);
  assertWithin(await world.read(university), KF_CHOICE);

  // Igrač republike: isti opseg važi i na serveru.
  await saveStateUniversityFocus(world.simulationId, world.id.M, { universityIds: [university], skillWeights: weights([10, 10, 10, 10]) });
  assertWithin(await world.read(university), KF_CHOICE);

  await saveMandateOptionRow({ simulationId: world.simulationId, stateId: world.id.K, post: 'education', optionKey: 'education.focus', enabled: true, params: {}, turnNumber: 1 });
  const guidance = await loadUniversityGuidance(world.simulationId, world.id.M);
  assert.deepEqual([guidance.targets, guidance.isMinisterSteering], [{}, true]);
  await world.runMinister(world.id.M);
  assertWithin(await world.read(university), guidance.target);
});

test('autonomna republika i republika van KF usmjeravaju bez ograničenja', async () => {
  const world = await createMember();
  const university = await world.add('Slobodan');
  await updateCityUniversity(world.simulationId, world.cityId, university, { payer: 'confederation', skillWeights: KF_CHOICE });
  await updateConfederationRulesRecord(world.simulationId, world.id.K, { members: [{ stateId: world.id.M, universityControl: 'autonomous' }] });
  const autonomous = await world.runMinister(world.id.M);
  assert.equal(autonomous.actions.length, 1);
  assert.doesNotMatch(autonomous.actions[0].reason, /smjernice KF/);
  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [world.id.M]);
  assert.equal(await loadUniversityGuidance(world.simulationId, world.id.M), null);
});
