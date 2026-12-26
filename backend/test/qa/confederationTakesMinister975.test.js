import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { describeCandidateShortage, listAppointable } from '../../../frontend/src/utils/candidateSupplyUi.js';
import { loadFrontendModule } from '../helpers/frontendDomHarness.js';
import { createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

// Konfederacija smije preuzeti inzenjera iz vlade clanice (REQ-SW-1390, #975).
const government = await import('../../src/services/government/governmentActionService.js');
const { getStateGovernmentRecord } = await import('../../src/services/government/governmentReadService.js');
const { listStateGovernmentPosts } = await import('../../src/repositories/simulationGovernmentRepository.js');
const { insertEngineer, findSimulationEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { planPremierAppoint } = await import('../../src/services/premier/premierCabinetService.js');
const { appointmentWarning } = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/utils/governmentUi.js', import.meta.url)));

test.after(removeTemporaryDatabase);

async function setup() {
  const simulationId = await createSimulation('Konfederacija');
  const first = await createState(simulationId, 'Prva', 100);
  const second = await createState(simulationId, 'Druga', 100);
  const outsider = await createState(simulationId, 'Strana', 100);
  const confederationId = await createConfederation(simulationId, 'Savez', [first, second]);
  const add = (stateId, firstName) => insertEngineer(simulationId, {
    firstName, lastName: 'Test', skill: 'development', level: 1, xp: 0, homeStateId: stateId, workStateId: stateId,
    universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, perkKey: 'industrialist'
  });
  const appoint = (stateId, post, engineerId) => government.appointGovernmentMember(simulationId, stateId, { post, engineerId });
  const seat = async (stateId, post, name) => { const id = await add(stateId, name); await appoint(stateId, post, id); return id; };
  const posts = async (stateId) => Object.fromEntries((await listStateGovernmentPosts(stateId)).map((entry) => [entry.post, entry.engineer.id]));
  return { simulationId, first, second, outsider, confederationId, add, appoint, seat, posts };
}

test('konfederacija uzima ministra i premijera republike, a mjesta u republici ostaju prazna', async () => {
  const world = await setup();
  const premier = await world.seat(world.first, 'premier', 'Premijer');
  const finance = await world.seat(world.first, 'finance', 'Ministar');
  const record = await getStateGovernmentRecord(world.simulationId, world.confederationId);
  const candidate = record.candidates.find(({ id }) => id === finance);
  assert.equal(candidate.inMemberGovernment, true);
  assert.match(appointmentWarning(candidate, 'defense'), /Napušta funkciju u vladi države Prva: .*ostaje prazno/);
  const post = record.posts.find((entry) => entry.post === 'defense');
  assert.equal(describeCandidateShortage(record, post), null);
  assert.equal(listAppointable(record, post).length, 2);

  await world.appoint(world.confederationId, 'defense', finance);
  await world.appoint(world.confederationId, 'premier', premier);
  assert.deepEqual(await world.posts(world.first), {});
  assert.deepEqual(await world.posts(world.confederationId), { defense: finance, premier });
  assert.equal((await findSimulationEngineer(world.simulationId, finance)).workStateId, world.confederationId);
  await assert.rejects(world.appoint(world.confederationId, 'finance', finance), { code: 'engineer_in_government' });
});

test('republika ne uzima ministra konfederacije ni druge republike, a konfederacija ni strane države', async () => {
  const world = await setup();
  const own = await world.seat(world.confederationId, 'finance', 'Savezni');
  const peer = await world.seat(world.second, 'finance', 'Susjed');
  const foreign = await world.seat(world.outsider, 'finance', 'Strani');
  await assert.rejects(world.appoint(world.first, 'defense', own), { code: 'engineer_in_government' });
  await assert.rejects(world.appoint(world.first, 'defense', peer), { code: 'engineer_in_government' });
  await assert.rejects(world.appoint(world.confederationId, 'defense', foreign), { code: 'engineer_not_in_state' });
  const record = await getStateGovernmentRecord(world.simulationId, world.first);
  assert.equal(record.candidates.some(({ inMemberGovernment }) => inMemberGovernment), false);
  assert.deepEqual(record.reshuffle.candidates, []);
});

test('rekonstrukcija konfederacije prima ministre republika i čuva razmak', async () => {
  const world = await setup();
  for (const post of ['premier', 'finance', 'defense']) await world.seat(world.confederationId, post, `Savezni ${post}`);
  const taken = [await world.seat(world.first, 'finance', 'Prvi'), await world.seat(world.second, 'defense', 'Drugi')];
  const record = await getStateGovernmentRecord(world.simulationId, world.confederationId);
  assert.deepEqual(record.reshuffle.candidates.map(({ id }) => id).sort(), [...taken].sort());
  const assignments = [{ post: 'finance', engineerId: taken[0] }, { post: 'defense', engineerId: taken[1] }];
  await run('UPDATE simulations SET turn_number = 5 WHERE id = ?;', [world.simulationId]);
  await government.reshuffleGovernment(world.simulationId, world.confederationId, { assignments });
  const posts = await world.posts(world.confederationId);
  assert.deepEqual([posts.finance, posts.defense], taken);
  assert.deepEqual([await world.posts(world.first), await world.posts(world.second)], [{}, {}]);
  await assert.rejects(government.reshuffleGovernment(world.simulationId, world.confederationId, { assignments }), { code: 'cabinet_reshuffle_cooldown' });
});

test('AI premijer konfederacije bira samo slobodne inženjere', async () => {
  const world = await setup();
  await world.seat(world.first, 'finance', 'Ministar');
  const params = { fillEmpty: true, replaceBetter: true, minTurnsInPost: 4, minGainPercent: 25 };
  const plan = () => planPremierAppoint({ simulationId: world.simulationId, stateId: world.confederationId, stateName: 'Savez' }, params, 8);
  assert.deepEqual((await plan()).actions, []);
  const free = await world.add(world.second, 'Slobodan');
  assert.deepEqual((await plan()).actions.map(({ engineerId }) => engineerId), [free]);
});
