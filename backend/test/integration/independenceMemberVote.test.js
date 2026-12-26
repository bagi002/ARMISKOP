import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDEPENDENCE_VOTE_KIND, describeIndependenceVotes, resolveIndependenceVote, tallyIndependenceVotes
} from '../../../shared/confederation/index.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');
const { applyForeignConsent } = await import('../../src/services/foreign/foreignConsentService.js');
const { settleAiStateDecisions } = await import('../../src/services/multiplayer/aiDecisionSettlement.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { listPoliticsChronicleEvents } = await import('../../src/repositories/simulationChroniclePoliticsEventsRepository.js');

// REQ-SW-802: preostale clanice glasaju o odgovoru na nezavisnost; prosta vecina, izjednacenje rjesava snaga.
const ai = (stateId, relation, strength = 0, extra = {}) => ({ stateId, name: `R${stateId}`, relation, strength, ...extra });

test('AI pravilo: odnos, srodnost, separatizam i teznja jacoj KF', () => {
  assert.equal(resolveIndependenceVote(ai(1, 0)), 'peaceful');
  assert.equal(resolveIndependenceVote(ai(1, -11)), 'war');
  assert.equal(resolveIndependenceVote(ai(1, -25, 0, { sameNation: true })), 'peaceful');
  assert.equal(resolveIndependenceVote(ai(1, -20, 0, { independenceDesire: 80 })), 'peaceful');
  assert.equal(resolveIndependenceVote(ai(1, 10, 0, { powerBias: 50 })), 'war');
  assert.equal(resolveIndependenceVote(ai(1, 90, 0, { atWar: true })), 'war');
  // AI ne glasa umjesto igraca: bez glasa je uzdrzan.
  assert.equal(resolveIndependenceVote(ai(1, 90, 0, { isPlayer: true })), 'abstain');
});

test('prosta vecina: mir, rat; izjednacenje rjesava snaga; bez glasova nema ishoda', () => {
  const peace = tallyIndependenceVotes([ai(1, 20), ai(2, 30), ai(3, -60, 900)]);
  assert.deepEqual([peace.peaceful, peace.war, peace.outcome, peace.decidedBy], [2, 1, 'peaceful', 'majority']);
  const war = tallyIndependenceVotes([ai(1, -40, 10), ai(2, -50, 10), ai(3, 40, 900)]);
  assert.deepEqual([war.outcome, war.decidedBy], ['war', 'majority']);
  const tie = tallyIndependenceVotes([ai(1, 40, 300), ai(2, -40, 100)]);
  assert.deepEqual([tie.outcome, tie.decidedBy, tie.peacefulStrength, tie.warStrength], ['peaceful', 'strength', 300, 100]);
  assert.equal(tallyIndependenceVotes([ai(1, 40, 100), ai(2, -40, 300)]).outcome, 'war');
  assert.match(describeIndependenceVotes(tie), /Izjednačeno; jače članice/);
  const none = tallyIndependenceVotes([ai(1, 40, 0, { isPlayer: true })]);
  assert.deepEqual([none.cast, none.outcome, none.abstain], [0, null, 1]);
  assert.equal(tallyIndependenceVotes([ai(1, 40, 5), ai(2, -40, 5)]).outcome, null);
});

// KF sa clanicama A, B (AI) i opciono igracevom; republika proglasava nezavisnost u potezu 10.
async function crisisScenario({ relations, strengths, withPlayer = false }) {
  const simulationId = await createSimulation(`IndVote-${Date.now()}-${Math.random()}`);
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  const members = [];
  for (const name of ['A', 'B', ...(withPlayer ? ['Igraceva'] : [])]) members.push(await createState(simulationId, name, 100));
  const republic = await createState(simulationId, 'Republika', 100);
  const confederationId = await createConfederation(simulationId, 'KF', [...members, republic]);
  let player = null;
  if (withPlayer) {
    const playerId = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [simulationId])).lastID);
    player = members[2];
    await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, player]);
  }
  for (const [index, value] of relations.entries()) {
    await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
      [simulationId, Math.min(members[index], republic), Math.max(members[index], republic), value]);
  }
  // KF je mnogo jaca od republike: bez glasanja AI KF bi objavila rat (REQ-SW-760).
  for (const [stateId, points] of [[confederationId, 5000], [republic, 10], ...members.map((id, index) => [id, strengths?.[index] ?? 0])]) {
    await run('INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points) VALUES (?, ?, 10, 1950, 1, ?);',
      [simulationId, stateId, points]);
  }
  const declared = await declareIndependence(simulationId, republic);
  const crisis = async () => (await all('SELECT status, vote_summary FROM simulation_independence_crises WHERE id = ?;', [declared.crisisId]))[0];
  const decision = async (id) => (await all('SELECT * FROM simulation_pending_decisions WHERE id = ?;', [id]))[0];
  const votes = () => all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ?;', [simulationId, INDEPENDENCE_VOTE_KIND]);
  const answerAi = () => applyForeignConsent(simulationId, { forceStateIds: new Set([confederationId]) });
  const settle = () => settleAiStateDecisions(simulationId, new Set([confederationId, members[0], members[1], republic]));
  const nextTurn = () => run('UPDATE simulations SET turn_number = 11 WHERE id = ?;', [simulationId]);
  return { simulationId, confederationId, player, declared, crisis, decision, votes, answerAi, settle, nextTurn };
}

test('vecina za mir pusta republiku mirno iako bi KF po snazi ratovala', async () => {
  const world = await crisisScenario({ relations: [20, 30] });
  assert.equal((await world.votes()).length, 0, 'AI članice ne dobijaju odluku za glas');
  await world.answerAi();
  const crisis = await world.crisis();
  assert.equal(crisis.status, 'peaceful');
  assert.deepEqual(JSON.parse(crisis.vote_summary).outcome, 'peaceful');
  assert.match((await world.decision(world.declared.pendingDecisionId)).result_note, /za mir 10 \(A, B\).*Većina odlučuje: mirni razlaz/);
  // Rezultat glasanja ide u hroniku.
  const events = await listPoliticsChronicleEvents(world.simulationId, { turnNumber: 10, year: 1950, month: 1 });
  assert.equal(events.find((event) => event.type === 'independence_vote')?.payload.vote.peaceful, 10);
});

test('vecina za rat pokrece rat za nezavisnost', async () => {
  const world = await crisisScenario({ relations: [-40, -60] });
  await world.answerAi();
  const crisis = await world.crisis();
  assert.equal(crisis.status, 'war');
  assert.equal(JSON.parse(crisis.vote_summary).war, 10);
});

test('izjednaceno 1:1: odlucuje strana jacih clanica', async () => {
  const peace = await crisisScenario({ relations: [40, -40], strengths: [300, 100] });
  await peace.answerAi();
  assert.equal((await peace.crisis()).status, 'peaceful');
  assert.equal(JSON.parse((await peace.crisis()).vote_summary).decidedBy, 'strength');
  const war = await crisisScenario({ relations: [40, -40], strengths: [100, 300] });
  await war.answerAi();
  assert.equal((await war.crisis()).status, 'war');
});

test('igrac-clanica glasa sama; bez glasa do roka glas mu se ne racuna', async () => {
  const world = await crisisScenario({ relations: [40, -40, 90], strengths: [300, 100, 0], withPlayer: true });
  const [vote] = await world.votes();
  assert.equal(Number(vote.state_id), world.player);
  // U potezu proglasenja KF ceka glas igraca; AI ne odlucuje umjesto njega.
  await world.settle();
  assert.equal((await world.decision(world.declared.pendingDecisionId)).status, 'pending');
  await assert.rejects(answerPendingDecision(world.simulationId, world.confederationId, world.declared.pendingDecisionId, 'war'), /još glasaju/);
  await world.nextTurn();
  await world.settle();
  assert.equal((await world.decision(vote.id)).status, 'expired');
  const summary = JSON.parse((await world.crisis()).vote_summary);
  assert.deepEqual([summary.peaceful, summary.war, summary.decidedBy, summary.outcome], [5, 5, 'strength', 'peaceful']);
  assert.equal(summary.ballots.find((ballot) => ballot.player).vote, 'abstain');
});

test('glas igraca za rat prevaga 2:1', async () => {
  const world = await crisisScenario({ relations: [40, -40, 90], strengths: [300, 100, 0], withPlayer: true });
  const [vote] = await world.votes();
  await answerPendingDecision(world.simulationId, world.player, vote.id, 'reject');
  await world.answerAi();
  assert.equal((await world.crisis()).status, 'war');
  assert.equal(JSON.parse((await world.crisis()).vote_summary).war, 10);
});

test.after(removeTemporaryDatabase);
