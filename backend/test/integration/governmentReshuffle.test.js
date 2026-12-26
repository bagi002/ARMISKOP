import assert from 'node:assert/strict';
import test from 'node:test';
import { planAppointments } from '../../../shared/government/index.js';
import { detectGovernmentChanges } from '../../src/chronicle/chronicleGovernmentDetectors.js';
import { createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const government = await import('../../src/services/government/governmentActionService.js');
const { listStateGovernmentPosts } = await import('../../src/repositories/simulationGovernmentRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { loadChroniclePolitics } = await import('../../src/repositories/simulationChroniclePoliticsStateRepository.js');

test.after(removeTemporaryDatabase);

const params = { fillEmpty: false, replaceBetter: true, minTurnsInPost: 4, minGainPercent: 25 };
const engineer = (id, name, perkKey, perkLevel) => ({ id, name, perkKey, perkLevel, level: 1 });

test('AI planira paket s različitim kandidatima i poštuje razmak', () => {
  const posts = [
    { post: 'premier', appointedTurn: 0, engineer: engineer(1, 'Premijer', 'builder', 1) },
    { post: 'defense', appointedTurn: 0, engineer: engineer(2, 'Odbrana', 'logistician', 1) },
    { post: 'education', appointedTurn: 0, engineer: engineer(3, 'Prosveta', 'academic', 1) }
  ];
  const candidates = [engineer(4, 'Prvi', 'logistician', 10), engineer(5, 'Drugi', 'academic', 10)];
  assert.deepEqual(planAppointments({ posts, candidates: candidates.slice(0, 1), turnNumber: 8 }, params).actions, []);
  assert.deepEqual(planAppointments({ posts, candidates, turnNumber: 8, lastReshuffleTurn: 1 }, params).actions, []);
  const { actions } = planAppointments({ posts, candidates, turnNumber: 9, lastReshuffleTurn: 1 }, params);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, 'reshuffle');
  assert.equal(new Set(actions[0].assignments.map(({ engineerId }) => engineerId)).size, 2);
});

test('AI ne imenuje inzenjera pred penzijom dok ima drugih', () => {
  const fill = { ...params, fillEmpty: true, replaceBetter: false };
  const old = { ...engineer(2, 'Stari', 'logistician', 10), graduatedTurn: 61 };
  const young = { ...engineer(3, 'Mladi', 'logistician', 1), graduatedTurn: 90 };
  const posts = [...['education', 'industry', 'infrastructure', 'foreign', 'finance', 'interior']
    .map((post, index) => ({ post, appointedTurn: 99, engineer: engineer(10 + index, post, 'academic', 1) }))];
  const pick = (candidates) => planAppointments({ posts, candidates, turnNumber: 100 }, fill).actions.map(({ engineerId }) => engineerId);
  assert.deepEqual(pick([old, young]), [3]);
  assert.deepEqual(pick([old]), [2]);
  assert.deepEqual(pick([{ ...young, id: 4, graduatedTurn: 80 }, young]), [3]);
});

function addEngineer(simulationId, stateId, firstName, changes = {}) {
  return insertEngineer(simulationId, {
    firstName, lastName: 'Test', skill: 'development', level: 1, xp: 0,
    homeStateId: stateId, workStateId: stateId, universityId: null, universityName: '',
    graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, perkKey: 'industrialist', ...changes
  });
}

test('rekonstrukcija je atomska, redovna imenovanja ne zatrpavaju Hroniku', async () => {
  const simulationId = await createSimulation('Vlada');
  const stateId = await createState(simulationId, 'Država', 100);
  const names = { [stateId]: 'Država' };
  const snapshot = async () => ({ stateNames: names, politics: await loadChroniclePolitics(simulationId) });
  const initial = await snapshot();
  const ids = [];
  for (const name of ['Premijer', 'Ana', 'Boris', 'Vera', 'Goran', 'Darko']) {
    ids.push(await addEngineer(simulationId, stateId, name));
  }
  const appoint = (post, index) => government.appointGovernmentMember(simulationId, stateId, { post, engineerId: ids[index] });
  await appoint('premier', 0);
  assert.deepEqual(detectGovernmentChanges(initial, await snapshot(), 0).map(({ type }) => type), ['government_formed']);
  const formed = await snapshot();
  await appoint('industry', 1);
  await appoint('defense', 2);
  const before = await snapshot();
  assert.deepEqual(detectGovernmentChanges(formed, before, 0), []);
  await assert.rejects(appoint('industry', 3), { code: 'cabinet_reshuffle_required' });
  await assert.rejects(appoint('education', 1), { code: 'engineer_in_government' });
  await assert.rejects(government.dismissGovernmentMember(simulationId, stateId, { post: 'defense' }),
    { code: 'cabinet_reshuffle_required' });

  const reshuffle = (first, second) => government.reshuffleGovernment(simulationId, stateId, { assignments: [
    { post: 'industry', engineerId: first },
    { post: 'defense', engineerId: second }
  ] });
  await assert.rejects(reshuffle(ids[3], 999999), { code: 'cabinet_reshuffle_candidate' });
  assert.equal((await listStateGovernmentPosts(stateId)).find(({ post }) => post === 'industry').engineer.id, ids[1]);
  await run('UPDATE simulations SET turn_number = 5 WHERE id = ?;', [simulationId]);
  await reshuffle(ids[3], ids[4]);
  const after = await snapshot();
  const [news, ...others] = detectGovernmentChanges(before, after, 5);
  assert.equal(news.type, 'government_reshuffled');
  assert.equal(news.payload.cabinet.filter(({ isNew }) => isNew).length, 2);
  assert.equal(others.length, 0);
  assert.deepEqual(detectGovernmentChanges(after, await snapshot(), 6), []);

  await run('UPDATE simulations SET turn_number = 12 WHERE id = ?;', [simulationId]);
  await assert.rejects(reshuffle(ids[5], ids[1]), { code: 'cabinet_reshuffle_cooldown' });
  await run('UPDATE simulations SET turn_number = 13 WHERE id = ?;', [simulationId]);
  await reshuffle(ids[5], ids[1]);
});

test('mandat premijera primjenjuje oba imenovanja i bilježi potez rekonstrukcije', async () => {
  const { planPremierAppoint, executePremierAppoint } = await import('../../src/services/premier/premierCabinetService.js');
  const simulationId = await createSimulation('Vlada AI');
  const stateId = await createState(simulationId, 'Država AI', 100);
  const world = { simulationId, stateId, stateName: 'Država AI' };
  for (const [post, name, perkKey] of [
    ['premier', 'Premijer', 'builder'], ['education', 'Ministar prosvete', 'academic'], ['defense', 'Ministar odbrane', 'logistician']
  ]) {
    const engineerId = await addEngineer(simulationId, stateId, name, { perkKey });
    await government.appointGovernmentMember(simulationId, stateId, { post, engineerId });
  }
  await addEngineer(simulationId, stateId, 'Novi kandidat za odbranu', { perkXp: 100000, perkKey: 'logistician' });
  await addEngineer(simulationId, stateId, 'Novi kandidat za prosvetu', { perkXp: 100000, perkKey: 'academic' });
  await run('UPDATE simulations SET turn_number = 8 WHERE id = ?;', [simulationId]);
  const plan = await planPremierAppoint(world, params, 8);
  assert.equal(plan.actions[0]?.assignments.length, 2);
  const report = { actions: [], skipped: [] };
  await executePremierAppoint({ simulationId, world, plan, report, turnNumber: 8 });
  assert.deepEqual(report.skipped, []);
  const { cabinetReshuffleTurns } = await loadChroniclePolitics(simulationId);
  assert.equal(cabinetReshuffleTurns[stateId], 8);
  const posts = await listStateGovernmentPosts(stateId);
  assert.equal(posts.filter(({ appointedTurn }) => appointedTurn === 8).length, 2);
});

test('prelazak ministra na mjesto premijera dijeli razmak, a bez slobodnih kandidata ne blokira', async () => {
  const simulationId = await createSimulation('Vlada premijer');
  const stateId = await createState(simulationId, 'Država P', 100);
  const ids = [];
  for (const name of ['Premijer', 'Ana', 'Boris', 'Vera']) ids.push(await addEngineer(simulationId, stateId, name));
  const appoint = (post, index) => government.appointGovernmentMember(simulationId, stateId, { post, engineerId: ids[index] });
  await appoint('premier', 0);
  await appoint('industry', 1);
  await appoint('defense', 2);
  await appoint('premier', 1);
  await appoint('industry', 3);
  await assert.rejects(appoint('premier', 2), { code: 'cabinet_reshuffle_cooldown' });
  await assert.rejects(government.reshuffleGovernment(simulationId, stateId, {
    assignments: [{ post: 'industry', engineerId: ids[0] }, { post: 'defense', engineerId: 999999 }]
  }), { code: 'cabinet_reshuffle_cooldown' });
  await run('DELETE FROM simulation_engineers WHERE id = ?;', [ids[0]]);
  await appoint('premier', 2);
  assert.equal((await listStateGovernmentPosts(stateId)).find(({ post }) => post === 'premier').engineer.id, ids[2]);
});

test('ministar unutrasnjih poslova ne uzima clana tudje vlade za premijera', async () => {
  const { INTERIOR_HANDLERS } = await import('../../src/services/interior/interiorHandlers.js');
  const simulationId = await createSimulation('Vlada KF');
  const [federationId, memberId] = [await createState(simulationId, 'Savez', 100), await createState(simulationId, 'Republika', 100)];
  await run('INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);',
    [simulationId, federationId, memberId]);
  const ministerId = await addEngineer(simulationId, memberId, 'Ministar', { perkXp: 100000 });
  await government.appointGovernmentMember(simulationId, memberId, { post: 'industry', engineerId: ministerId });
  const plan = () => INTERIOR_HANDLERS['interior.successor'].plan({ simulationId, stateId: federationId }, { allowMinisters: true }, 1);
  assert.deepEqual((await plan()).actions, []);
  const freeId = await addEngineer(simulationId, memberId, 'Slobodan');
  assert.equal((await plan()).actions[0].engineer.id, freeId);
});
