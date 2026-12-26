import assert from 'node:assert/strict';
import test from 'node:test';
import { JOIN_VOTE_KIND, describeJoinVotes, tallyJoinVotes } from '../../../shared/confederation/index.js';
import { decideConfederationJoin, planConfederation } from '../../../shared/government/index.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { applyForeignConsent } = await import('../../src/services/foreign/foreignConsentService.js');
const { settleAiStateDecisions } = await import('../../src/services/multiplayer/aiDecisionSettlement.js');
const { answerPendingDecision, createPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { requestPlayerVotes } = await import('../../src/services/confederation/joinVoteService.js');

// REQ-SW-733: prijem u konfederaciju trazi 2/3 glasova clanica, a druga nacija u miru i dobre odnose sa svima.
const members = (...relations) => relations.map((relation, index) => ({ stateId: index + 1, name: `R${index + 1}`, relation }));

test('potrebno je 2/3 svih clanica; uzdrzan glas nije podrska', () => {
  // BALKANIKA: od 6 republika samo SR Srbija (58) ima odnos sa Rumunijom.
  const balkanika = tallyJoinVotes(members(0, 0, 0, 58, 0, 0));
  assert.deepEqual([balkanika.yes, balkanika.needed, balkanika.passed], [1, 4, false]);
  assert.match(describeJoinVotes(balkanika), /1\/6 za, treba 4/);
  assert.equal(tallyJoinVotes(members(60, 60, 60, 60, 0, 0)).passed, true);
  assert.equal(tallyJoinVotes(members(60, 60, 60, 0, 0, 0)).passed, false);
  const open = tallyJoinVotes([...members(60, 0), { stateId: 9, name: 'Igrac', relation: 60, playerVote: 'open' }]);
  assert.deepEqual([open.passed, open.canPass], [false, true]);
  assert.equal(tallyJoinVotes([{ stateId: 1, name: 'R', relation: 90, atWar: true }]).passed, false);
});

test('druga nacija u miru ulazi samo kada su sve clanice prijatelji i odnos je 20 iznad praga', () => {
  const params = { confederationRelation: 50 };
  const all60 = tallyJoinVotes(members(60, 60, 60));
  const most60 = tallyJoinVotes(members(60, 60, 0));
  assert.equal(decideConfederationJoin({ relation: 72, sameNation: false, tally: all60 }, params).accept, true);
  assert.equal(decideConfederationJoin({ relation: 62, sameNation: false, tally: all60 }, params).accept, false);
  assert.equal(decideConfederationJoin({ relation: 72, sameNation: false, tally: most60 }, params).accept, false);
  assert.equal(decideConfederationJoin({ relation: 55, sameNation: true, tally: most60 }, params).accept, true);
  assert.equal(decideConfederationJoin({ relation: 90, sameNation: true, tally: tallyJoinVotes(members(60, 0, 0)) }, params).accept, false);
});

test('drzava ne salje zahtjev bez izgleda za 2/3 glasova', () => {
  const params = { joinConfederation: true, joinRelation: 60, contributionPercent: 10 };
  const candidate = { stateId: 1, name: 'KF', relation: 85, sameNation: true };
  const plan = (tally, extra = {}) => planConfederation({ candidates: [{ ...candidate, ...extra, tally }] }, params);
  assert.match(plan(tallyJoinVotes(members(60, 0, 0))).reason, /nema 2\/3 podrške/);
  assert.equal(plan(tallyJoinVotes(members(60, 60, 0))).action, 'join');
  assert.equal(plan(tallyJoinVotes(members(60, 60, 0)), { sameNation: false }).action, null);
  assert.equal(plan(tallyJoinVotes(members(60, 60, 60)), { sameNation: false }).action, 'join');
});

// Tri republike; trecu vodi igrac. Kandidat je iste nacije, pa odlucuje samo glasanje.
async function voteScenario(relations) {
  const simulationId = await createSimulation(`Vote-${Date.now()}-${Math.random()}`);
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  const republics = [];
  for (const name of ['R1', 'R2', 'Igraceva']) republics.push(await createState(simulationId, name, 100));
  const confederationId = await createConfederation(simulationId, 'KF', republics);
  const candidate = await createState(simulationId, 'Kandidat', 100);
  await run('UPDATE simulation_states SET nationality_id = (SELECT nationality_id FROM simulation_states WHERE id = ?) WHERE id = ?;', [republics[0], candidate]);
  const player = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [simulationId])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player, republics[2]]);
  for (const [stateId, value] of [[confederationId, 80], ...republics.map((id, index) => [id, relations[index]])]) {
    await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
      [simulationId, Math.min(stateId, candidate), Math.max(stateId, candidate), value]);
  }
  const payload = { memberId: candidate, memberName: 'Kandidat', confederationName: 'KF', contributionPercent: 10 };
  const joinId = await createPendingDecision({
    simulationId, stateId: confederationId, post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join', payload, summary: 'x', visibleTurn: 10
  });
  await requestPlayerVotes(simulationId, { id: joinId, stateId: confederationId, payload, visibleTurn: 10 }, createPendingDecision);
  const decision = async (id) => (await all('SELECT * FROM simulation_pending_decisions WHERE id = ?;', [id]))[0];
  const vote = async () => (await all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ?;', [simulationId, JOIN_VOTE_KIND]));
  const isMember = async () => (await all('SELECT 1 FROM simulation_confederation_members WHERE member_state_id = ?;', [candidate])).length === 1;
  const settle = () => settleAiStateDecisions(simulationId, new Set([confederationId, republics[0], republics[1], candidate]));
  const nextTurn = () => run('UPDATE simulations SET turn_number = 11 WHERE id = ?;', [simulationId]);
  return { simulationId, confederationId, player: republics[2], joinId, decision, vote, isMember, settle, nextTurn };
}

test('igrac-clanica dobija glasanje; odluka ceka sledeci potez i njegov glas odlucuje', async () => {
  const world = await voteScenario([60, 0, 0]);
  const votes = await world.vote();
  assert.deepEqual(votes.map((row) => Number(row.state_id)), [world.player]);
  await world.settle();
  assert.equal((await world.decision(world.joinId)).status, 'pending');
  await assert.rejects(answerPendingDecision(world.simulationId, world.confederationId, world.joinId, 'confirm'), /još glasaju/);
  await answerPendingDecision(world.simulationId, world.player, votes[0].id, 'confirm');
  await world.nextTurn();
  await world.settle();
  assert.equal((await world.decision(world.joinId)).status, 'confirmed');
  assert.equal(await world.isMember(), true);
});

test('glas protiv obara prijem, a prisilna potvrda ne zaobilazi glasanje', async () => {
  const world = await voteScenario([60, 0, 90]);
  const [vote] = await world.vote();
  await answerPendingDecision(world.simulationId, world.player, vote.id, 'reject');
  await answerPendingDecision(world.simulationId, world.confederationId, world.joinId, 'confirm');
  const join = await world.decision(world.joinId);
  assert.equal(join.status, 'failed');
  assert.match(join.result_note, /5\/15 za, treba 10/);
  assert.equal(await world.isMember(), false);
});

test('bez odgovora igraca u sledecem potezu odlucuje ostatak i glasanje se zatvara', async () => {
  const world = await voteScenario([60, 0, 90]);
  await world.nextTurn();
  await applyForeignConsent(world.simulationId, { forceStateIds: new Set([world.confederationId]) });
  assert.equal((await world.decision(world.joinId)).status, 'rejected');
  assert.equal((await world.vote())[0].status, 'expired');
  assert.equal(await world.isMember(), false);
});

test.after(removeTemporaryDatabase);
