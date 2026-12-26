import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveUprisingSupport, tallyJoinVotes } from '../../../shared/confederation/index.js';
import { createConfederation, createSimulation, createState, createWarRecord, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { insertUprising } = await import('../../src/repositories/simulationUprisingRepository.js');
const { loadJoinTally } = await import('../../src/services/confederation/joinVoteService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-775: prijem drzave nastale ustankom zavisi od odnosa prema objema stranama i stava prema konfederaciji.
test('dobar odnos sa napadnutom clanicom umanjuje podrsku, a stav je pomjera do 10 poena', () => {
  assert.equal(resolveUprisingSupport({ relation: 70, attackedRelation: 60 }), 40);
  assert.equal(resolveUprisingSupport({ relation: 60, attackedRelation: -80 }), 60);
  assert.equal(resolveUprisingSupport({ relation: 45, stance: { powerBias: 50 } }), 55);
  assert.equal(resolveUprisingSupport({ relation: 55, stance: { powerBias: -50 } }), 45);
  assert.equal(resolveUprisingSupport({ relation: 55, stance: { powerBias: 50, independence: 'separatist' } }), 45);
  assert.equal(resolveUprisingSupport({ relation: 55, attackedRelation: 100, isAttacked: true, stance: { powerBias: -50 } }), 55);
});

test('glas igraca ostaje slobodan', () => {
  const [ballot] = tallyJoinVotes([{ stateId: 1, name: 'R', relation: 60, support: 10, playerVote: 'yes' }]).ballots;
  assert.equal(ballot.vote, 'yes');
});

test('zbir glasova koristi oba odnosa samo za kandidata iz ustanka protiv clanice', async () => {
  const simulationId = await createSimulation('Glasanje poslije ustanka');
  const ids = {};
  for (const name of ['Ustanici', 'Kandidat', 'Napadnuta', 'Saveznica', 'Pristalica']) ids[name] = await createState(simulationId, name, 100);
  const confederationId = await createConfederation(simulationId, 'KF', [ids.Napadnuta, ids.Saveznica, ids.Pristalica]);
  const relate = (a, b, value) => run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, ?);',
    [simulationId, Math.min(a, b), Math.max(a, b), value]);
  await relate(ids.Ustanici, ids.Saveznica, 30);
  await relate(ids.Kandidat, ids.Saveznica, 60);
  for (const candidate of [ids.Ustanici, ids.Kandidat]) await relate(candidate, ids.Pristalica, 60);
  await relate(ids.Napadnuta, ids.Saveznica, 80);
  const { wars: [war] } = await createWarRecord(simulationId, {
    name: 'Ustanak', sideAParticipantIds: [ids.Ustanici], sideBParticipantIds: [ids.Napadnuta]
  });
  await insertUprising(simulationId, {
    stateId: ids.Ustanici, targetStateId: ids.Napadnuta, nationalityId: null, warId: war.id, turnNumber: 0, cityIds: [], cellCount: 1
  });
  const votes = async (candidate) => Object.fromEntries(
    (await loadJoinTally(simulationId, confederationId, candidate)).ballots.map((ballot) => [ballot.name, ballot.vote])
  );
  // REQ-SW-797: napadnuta clanica ne glasa (nema veto), AI clanica je za uz pozitivnu podrsku, dovoljna je polovina.
  assert.deepEqual(await votes(ids.Ustanici), { Saveznica: 'no', Pristalica: 'yes' });
  const rebelTally = await loadJoinTally(simulationId, confederationId, ids.Ustanici);
  assert.equal(rebelTally.uprising, true);
  assert.equal(rebelTally.needed, 5);
  assert.equal(rebelTally.passed, true);
  assert.deepEqual(await votes(ids.Kandidat), { Napadnuta: 'no', Saveznica: 'yes', Pristalica: 'yes' });
});
