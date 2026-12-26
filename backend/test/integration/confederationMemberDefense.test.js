import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWarParticipantRecords, all, createConfederation, createSimulation, createState, createPeaceAgreementRecord, createWarRecord,
  getWarDetailRecord, removeTemporaryDatabase, run
} from '../helpers/warBattleTestHarness.js';

// Napad na clanicu uvodi konfederaciju u rat (REQ-SW-735, Issue #31).
const { PENDING_DECISION_EXECUTORS } = await import('../../src/services/government/pendingDecisionExecutors.js');
const { insertTreaty } = await import('../../src/repositories/diplomacy/treatyRepository.js');
const { listPendingOffers } = await import('../../src/repositories/diplomacy/treatyOfferRepository.js');
const { loadMovementRelations } = await import('../../src/repositories/movement/movementRelationsRepository.js');

async function setup() {
  const id = await createSimulation(`KF-${Date.now()}-${Math.random()}`);
  const hungary = await createState(id, 'Madjarska', 93000);
  const serbia = await createState(id, 'SR Srbija', 88000);
  const croatia = await createState(id, 'SR Hrvatska', 56000);
  const sfrj = await createConfederation(id, 'SFRJ', [serbia, croatia]);
  return { id, hungary, serbia, croatia, sfrj };
}

async function sides(simulationId, warId = null) {
  const [last] = await all('SELECT MAX(id) AS id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  const detail = await getWarDetailRecord(simulationId, warId ?? last.id);
  const of = (side) => detail.sides[side].participants.map((entry) => entry.stateId).sort((a, b) => a - b);
  return { warId: detail.war.id, A: of('A'), B: of('B') };
}

const war = (game, a, b) => createWarRecord(game.id, {
  name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: a, sideBParticipantIds: b
});

const declare = (game, stateId, targetId) => PENDING_DECISION_EXECUTORS.declare_war(game.id, {
  stateId, payload: { targetId, targetName: 'Meta', stateName: 'Napadac' }
});

test('objava rata premijera clanici uvodi KF i ostale clanice na stranu mete', async () => {
  const game = await setup();
  // U partiji sa igracima drzava bez igraca je AI: clanica ulazi odmah, bez odluke koja ceka GM-a.
  await run("UPDATE simulations SET mode = 'single_player' WHERE id = ?;", [game.id]);
  await declare(game, game.hungary, game.serbia);
  const result = await sides(game.id);
  assert.deepEqual(result.A, [game.hungary]);
  assert.deepEqual(result.B, [game.serbia, game.croatia, game.sfrj]);
  const { relations } = await loadMovementRelations(game.id);
  assert.ok(relations.enemies[String(game.sfrj)].includes(game.hungary), 'vojska KF ima neprijatelja');
});

test('rat kreiran na stranici ratova uvodi KF tacno jednom', async () => {
  const game = await setup();
  await war(game, [game.hungary], [game.serbia, game.croatia]);
  assert.deepEqual((await sides(game.id)).B, [game.serbia, game.croatia, game.sfrj]);
  await war(game, [game.hungary], [game.serbia, game.sfrj]);
  assert.deepEqual((await sides(game.id)).B, [game.serbia, game.sfrj]);
});

test('KF ne ulazi u rat izmedju clanica, u svoj rat protiv clanice ni u rat koji je clanica objavila', async () => {
  const game = await setup();
  await war(game, [game.croatia, game.hungary], [game.serbia]);
  assert.deepEqual((await sides(game.id)).B, [game.serbia]);
  await war(game, [game.serbia], [game.hungary]);
  assert.deepEqual(await sides(game.id).then(({ A, B }) => [A, B]), [[game.serbia], [game.hungary]]);
  await war(game, [game.sfrj], [game.serbia]);
  assert.deepEqual(await sides(game.id).then(({ A, B }) => [A, B]), [[game.sfrj], [game.serbia]]);
  // KF vec ratuje protiv te clanice, pa je ne brani od treceg.
  await war(game, [game.hungary], [game.serbia]);
  assert.deepEqual((await sides(game.id)).B, [game.serbia]);
});

test('sporazum sa KF krsi napadac, a KF ne gubi reputaciju', async () => {
  const game = await setup();
  await insertTreaty(game.id, { kind: 'non_aggression', stateAId: game.sfrj, stateBId: game.hungary, startTurn: 0, endTurn: 20 });
  await war(game, [game.hungary], [game.serbia]);
  assert.ok((await sides(game.id)).B.includes(game.sfrj));
  const broken = await all("SELECT state_a_id FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'treaty_broken';", [game.id]);
  assert.deepEqual(broken.map((row) => Number(row.state_a_id)), [game.hungary]);
});

test('poziv saveznika se zatvara kada pozvana drzava vec udje u rat', async () => {
  const game = await setup();
  const ally = await createState(game.id, 'Saveznik', 50000);
  for (const friend of [game.sfrj, ally]) {
    await insertTreaty(game.id, { kind: 'alliance', stateAId: game.serbia, stateBId: friend, startTurn: 0, endTurn: 20 });
  }
  await war(game, [game.hungary], [game.serbia]);
  assert.deepEqual((await listPendingOffers(game.id)).map((offer) => offer.toStateId), [ally]);
  const { warId } = await sides(game.id);
  await addWarParticipantRecords(game.id, warId, { side: 'B', participantIds: [ally], expectedVersion: (await getWarDetailRecord(game.id, warId)).war.version });
  assert.equal((await listPendingOffers(game.id)).length, 0);
});

test('mirovni pakt KF sa napadacem ne obara objavu rata, ali KF ostaje van', async () => {
  const game = await setup();
  await war(game, [game.hungary], [game.sfrj]);
  const { war: { id: warId }, sides: { A, B } } = await getWarDetailRecord(game.id, (await sides(game.id)).warId);
  const [first, second] = [A.participants[0].id, B.participants[0].id];
  await createPeaceAgreementRecord(game.id, warId, {
    name: 'Mir', scope: 'comprehensive', signatoryParticipantIds: [first, second],
    clauses: [{ type: 'non_aggression', firstParticipantId: first, secondParticipantId: second, durationMonths: 12 }]
  });
  await war(game, [game.hungary], [game.serbia]);
  assert.deepEqual((await sides(game.id)).B, [game.serbia]);
});

test.after(removeTemporaryDatabase);
