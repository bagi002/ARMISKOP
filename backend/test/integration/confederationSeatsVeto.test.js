import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDEPENDENCE_VOTE_KIND, JOIN_VOTE_KIND, applyIndependenceVetoes, applyJoinVetoes, describeJoinVotes, pickAiIndependenceVeto,
  pickAiJoinVeto, resolveMemberSeats, resolveVetoStatus, tallyIndependenceVotes, tallyJoinVotes, tallyUprisingJoinVotes,
  vetoCooldownTurns
} from '../../../shared/confederation/index.js';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { loadJoinTally, requestPlayerVotes } = await import('../../src/services/confederation/joinVoteService.js');
const { loadIndependenceTally } = await import('../../src/services/confederation/independenceVoteService.js');
const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');
const { answerPendingDecision, createPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { loadConfederationMembersStance } = await import('../../src/services/diplomacy/confederationStanceRead.js');

// REQ-SW-897: glasovi clanica KF imaju tezinu (poslanici po snazi), a svaka republika ima veto jednom u dvije godine.
const member = (stateId, relation, seats, extra = {}) => ({ stateId, name: `R${stateId}`, relation, seats, ...extra });

test('poslanici po snazi: snaga 0..100 daje 1..10 poslanika, prosjek 5', () => {
  assert.deepEqual([0, 4, 50, 76, 100].map(resolveMemberSeats), [1, 1, 5, 8, 10]);
  assert.equal(resolveMemberSeats(undefined), 5);
  assert.equal(resolveMemberSeats(500), 10);
});

test('prijem: jaka republika nadglasava dvije slabe, 2/3 se racuna u poslanicima', () => {
  const tally = tallyJoinVotes([member(1, 60, 8), member(2, 0, 1), member(3, 0, 1)]);
  assert.deepEqual([tally.total, tally.needed, tally.yes, tally.passed], [10, 7, 8, true]);
  assert.match(describeJoinVotes(tally), /8\/10 za, treba 7 poslanika/);
  const weak = tallyJoinVotes([member(1, 60, 1), member(2, 60, 1), member(3, 0, 8)]);
  assert.deepEqual([weak.yes, weak.needed, weak.passed], [2, 7, false]);
  // Ustanicko glasanje: polovina poslanika ostalih clanica.
  const uprising = tallyUprisingJoinVotes([{ ...member(1, 60, 6), support: 60 }, { ...member(2, 0, 4), support: 0 }]);
  assert.deepEqual([uprising.total, uprising.needed, uprising.passed], [10, 5, true]);
});

test('nezavisnost: vecina se racuna u poslanicima', () => {
  const ballot = (stateId, relation, seats) => ({ stateId, name: `R${stateId}`, relation, seats, strength: 0 });
  const tally = tallyIndependenceVotes([ballot(1, 20, 2), ballot(2, 20, 2), ballot(3, -60, 9)]);
  assert.deepEqual([tally.peaceful, tally.war, tally.outcome, tally.decidedBy], [4, 9, 'war', 'majority']);
});

test('veto: dvije godine su 8 poteza po kalendaru, prije toga veto nije raspoloziv', () => {
  assert.equal(vetoCooldownTurns(3), 8);
  assert.deepEqual(resolveVetoStatus({ lastVetoTurn: 10, turnNumber: 17, cooldownTurns: 8 }), { available: false, availableFromTurn: 18, lastVetoTurn: 10 });
  assert.equal(resolveVetoStatus({ lastVetoTurn: 10, turnNumber: 18, cooldownTurns: 8 }).available, true);
  assert.equal(resolveVetoStatus({ turnNumber: 1, cooldownTurns: 8 }).available, true);
});

test('AI veto prijema samo kada kandidat jako steti republici', () => {
  const eligible = new Set([1, 2, 3]);
  const tally = tallyJoinVotes([member(1, 60, 5), member(2, 60, 5), member(3, -60, 5)]);
  assert.equal(tally.passed, true);
  assert.deepEqual(pickAiJoinVeto(tally, eligible), { stateId: 3, blocked: 'yes' });
  assert.equal(pickAiJoinVeto(tally, new Set([1, 2])), null);
  assert.equal(pickAiJoinVeto(tallyJoinVotes([member(1, 60, 5), member(2, 60, 5), member(3, -20, 5)]), eligible), null);
  assert.equal(pickAiJoinVeto(tallyJoinVotes([member(1, 60, 1), member(2, 0, 9), member(3, -60, 1)]), eligible), null);
  assert.equal(pickAiJoinVeto(tallyJoinVotes([member(1, 60, 5), member(2, 60, 5), member(3, 10, 5, { atWar: true })]), eligible).stateId, 3);
  const vetoed = applyJoinVetoes(tally, [{ memberStateId: 3, blocked: 'yes' }], (id) => `R${id}`);
  assert.deepEqual([vetoed.passed, vetoed.canPass, vetoed.vetoedBy[0].name], [false, false, 'R3']);
  assert.match(describeJoinVotes(vetoed), /veto republike R3/);
});

test('AI veto nezavisnosti: suprotan jak stav obara ishod i vazi suprotan odgovor', () => {
  const ballot = (stateId, relation, seats) => ({ stateId, name: `R${stateId}`, relation, seats, strength: 0 });
  const tally = tallyIndependenceVotes([ballot(1, 90, 2), ballot(2, -40, 2), ballot(3, -40, 2)]);
  assert.equal(tally.outcome, 'war');
  const pick = pickAiIndependenceVeto(tally, new Set([1, 2, 3]));
  assert.deepEqual(pick, { stateId: 1, blocked: 'war' });
  const flipped = applyIndependenceVetoes(tally, [{ memberStateId: 1, blocked: 'war' }], (id) => `R${id}`);
  assert.deepEqual([flipped.outcome, flipped.decidedBy], ['peaceful', 'veto']);
  // Blago suprotan stav (relacija 40) nije dovoljan za veto; veto na drugi ishod se ne primjenjuje.
  assert.equal(pickAiIndependenceVeto(tallyIndependenceVotes([ballot(1, 40, 2), ballot(2, -40, 2), ballot(3, -40, 2)]), new Set([1])), null);
  assert.equal(applyIndependenceVetoes(tally, [{ memberStateId: 1, blocked: 'peaceful' }]).outcome, 'war');
});

// Tri AI republike (teritorija odredjuje snagu) i kandidat iste nacije; relations: odnos svake republike sa kandidatom.
async function joinWorld(relations, territories = [100, 100, 100]) {
  const simulationId = await createSimulation(`Veto-${Date.now()}-${Math.random()}`);
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  const republics = [];
  for (const [index, territory] of territories.entries()) republics.push(await createState(simulationId, `R${index + 1}`, territory));
  const confederationId = await createConfederation(simulationId, 'KF', republics);
  const candidate = await createState(simulationId, 'Kandidat', 100);
  await run('UPDATE simulation_states SET nationality_id = (SELECT nationality_id FROM simulation_states WHERE id = ?) WHERE id = ?;', [republics[0], candidate]);
  for (const [index, value] of relations.entries()) {
    await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
      [simulationId, Math.min(republics[index], candidate), Math.max(republics[index], candidate), value]);
  }
  const payload = { memberId: candidate, memberName: 'Kandidat', confederationName: 'KF', contributionPercent: 10 };
  const newJoin = async () => {
    const id = await createPendingDecision({
      simulationId, stateId: confederationId, post: 'foreign', optionKey: 'foreign.consent', kind: 'confederation_join', payload, summary: 'x', visibleTurn: 10
    });
    return { id, stateId: confederationId, payload, createdTurn: 10, visibleTurn: 10 };
  };
  const vetoRows = () => all('SELECT * FROM simulation_confederation_vetoes WHERE simulation_id = ?;', [simulationId]);
  return { simulationId, republics, confederationId, candidate, newJoin, vetoRows };
}

test('poslanici u glasanju slijede snagu clanica (teritorija)', async () => {
  const world = await joinWorld([60, 0, 0], [300, 100, 100]);
  const tally = await loadJoinTally(world.simulationId, world.confederationId, world.candidate);
  const seats = Object.fromEntries(tally.ballots.map((ballot) => [ballot.name, ballot.seats]));
  assert.deepEqual(seats, { R1: 9, R2: 3, R3: 3 });
  assert.deepEqual([tally.total, tally.needed, tally.yes], [15, 10, 9]);
  const stance = await loadConfederationMembersStance(world.simulationId, world.confederationId);
  assert.deepEqual(stance.members.map((entry) => [entry.name, entry.seats, entry.veto.available]).sort(), [['R1', 9, true], ['R2', 3, true], ['R3', 3, true]]);
});

test('AI republika vetom obara prijem; veto se trosi tek pri izvrsenju i vazi jednom u dvije godine', async () => {
  const world = await joinWorld([60, 60, -60]);
  const first = await world.newJoin();
  const estimate = await loadJoinTally(world.simulationId, world.confederationId, world.candidate, first);
  assert.deepEqual([estimate.passed, estimate.vetoedBy.map((entry) => entry.name)], [false, ['R3']]);
  assert.equal((await world.vetoRows()).length, 0, 'procjena ne troši pravo');
  assert.equal((await loadJoinTally(world.simulationId, world.confederationId, world.candidate)).passed, false, 'procjena prije zahtjeva');
  await loadJoinTally(world.simulationId, world.confederationId, world.candidate, first, { settle: true });
  assert.equal((await world.vetoRows()).length, 1);
  assert.equal((await loadJoinTally(world.simulationId, world.confederationId, world.candidate, first)).passed, false);
  // Sledeci zahtjev: R3 je potrosila veto, prijem prolazi.
  const second = await world.newJoin();
  assert.equal((await loadJoinTally(world.simulationId, world.confederationId, world.candidate, second, { settle: true })).passed, true);
  // Nakon dvije godine (8 poteza) veto je ponovo raspoloziv.
  await run('UPDATE simulations SET turn_number = 18 WHERE id = ?;', [world.simulationId]);
  const third = await world.newJoin();
  const again = await loadJoinTally(world.simulationId, world.confederationId, world.candidate, third, { settle: true });
  assert.deepEqual([again.passed, (await world.vetoRows()).length], [false, 2]);
});

test('igrac vetom obara prijem uprkos vecini, a drugi veto prije isteka dvije godine je odbijen', async () => {
  const world = await joinWorld([60, 60, 0]);
  const playerId = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [world.simulationId])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, world.republics[2]]);
  const join = await world.newJoin();
  await requestPlayerVotes(world.simulationId, join, createPendingDecision);
  const [vote] = await all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ?;', [world.simulationId, JOIN_VOTE_KIND]);
  // Dvije AI republike (10 od 15 poslanika) su za, pa prijem prolazi i bez igraca...
  assert.equal((await loadJoinTally(world.simulationId, world.confederationId, world.candidate, join)).passed, true);
  await answerPendingDecision(world.simulationId, world.republics[2], vote.id, 'veto');
  const resolved = (await all('SELECT * FROM simulation_pending_decisions WHERE id = ?;', [vote.id]))[0];
  assert.equal(resolved.status, 'rejected');
  assert.match(resolved.result_note, /Veto republike R3/);
  // ...ali veto je obara.
  const tally = await loadJoinTally(world.simulationId, world.confederationId, world.candidate, join);
  assert.deepEqual([tally.passed, tally.vetoedBy.map((entry) => entry.name)], [false, ['R3']]);
  await answerPendingDecision(world.simulationId, world.confederationId, join.id, 'confirm');
  const failed = (await all('SELECT * FROM simulation_pending_decisions WHERE id = ?;', [join.id]))[0];
  assert.equal(failed.status, 'failed');
  assert.match(failed.result_note, /veto republike R3/);
  // Novi zahtjev: veto je potrosen, ponovo moguc od poteza 18.
  const next = await world.newJoin();
  await requestPlayerVotes(world.simulationId, next, createPendingDecision);
  const [open] = (await all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ? AND status = ?;', [world.simulationId, JOIN_VOTE_KIND, 'pending']));
  await assert.rejects(answerPendingDecision(world.simulationId, world.republics[2], open.id, 'veto'), /ponovo je moguće od poteza 18/);
  await assert.rejects(answerPendingDecision(world.simulationId, world.confederationId, next.id, 'veto'), /ne može/);
});

test('nezavisnost: AI veto i igracev veto obaraju ishod glasanja, nezavisno od vecine', async () => {
  const simulationId = await createSimulation(`IndVeto-${Date.now()}`);
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  const members = [];
  for (const name of ['A', 'B', 'C']) members.push(await createState(simulationId, name, 100));
  const republic = await createState(simulationId, 'Republika', 100);
  const confederationId = await createConfederation(simulationId, 'KF', [...members, republic]);
  for (const [index, value] of [90, -40, -40].entries()) {
    await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
      [simulationId, Math.min(members[index], republic), Math.max(members[index], republic), value]);
  }
  const crisis = { id: 77, confederationStateId: confederationId, republicStateId: republic, declaredTurn: 10 };
  // Bez veta: B i C (rat) nadglasavaju A (mir), ali A ima jak stav za mir i veto.
  const tally = await loadIndependenceTally(simulationId, crisis);
  assert.deepEqual([tally.outcome, tally.decidedBy, tally.vetoedBy[0].name], ['peaceful', 'veto', 'A']);
  assert.equal((await all('SELECT * FROM simulation_confederation_vetoes WHERE simulation_id = ?;', [simulationId])).length, 0);
  const settled = await loadIndependenceTally(simulationId, crisis, { settle: true });
  assert.equal(settled.outcome, 'peaceful');
  assert.equal((await all('SELECT * FROM simulation_confederation_vetoes WHERE simulation_id = ?;', [simulationId])).length, 1);
  // Isti ishod se ponavlja pri svakom ucitavanju, bez novog veta.
  assert.equal((await loadIndependenceTally(simulationId, crisis, { settle: true })).outcome, 'peaceful');
  assert.equal((await all('SELECT * FROM simulation_confederation_vetoes WHERE simulation_id = ?;', [simulationId])).length, 1);
});

test('igrac na odluci nezavisnosti mora navesti ishod koji obara', async () => {
  const simulationId = await createSimulation(`IndPlayer-${Date.now()}`);
  await run('UPDATE simulations SET turn_number = 10 WHERE id = ?;', [simulationId]);
  const members = [];
  for (const name of ['A', 'B', 'Igraceva']) members.push(await createState(simulationId, name, 100));
  const republic = await createState(simulationId, 'Republika', 100);
  const confederationId = await createConfederation(simulationId, 'KF', [...members, republic]);
  const playerId = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [simulationId])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, members[2]]);
  for (const [index, value] of [20, 30].entries()) {
    await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
      [simulationId, Math.min(members[index], republic), Math.max(members[index], republic), value]);
  }
  await run('INSERT INTO simulation_state_turn_stats (simulation_id, state_id, turn_number, year, month, army_points) VALUES (?, ?, 10, 1950, 1, 5000);', [simulationId, confederationId]);
  await declareIndependence(simulationId, republic);
  const [vote] = await all('SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = ?;', [simulationId, INDEPENDENCE_VOTE_KIND]);
  await assert.rejects(answerPendingDecision(simulationId, members[2], vote.id, 'veto'), /navesti ishod/);
  await answerPendingDecision(simulationId, members[2], vote.id, 'veto', null, { vetoOutcome: 'peaceful' });
  const [crisisRow] = await all('SELECT id, declared_turn FROM simulation_independence_crises WHERE simulation_id = ?;', [simulationId]);
  const tally = await loadIndependenceTally(simulationId, {
    id: crisisRow.id, confederationStateId: confederationId, republicStateId: republic, declaredTurn: Number(crisisRow.declared_turn)
  });
  // A i B su za mir, ali igracev veto obara mir: vazi rat.
  assert.deepEqual([tally.outcome, tally.decidedBy, tally.vetoedBy[0].name], ['war', 'veto', 'Igraceva']);
});

test.after(removeTemporaryDatabase);
