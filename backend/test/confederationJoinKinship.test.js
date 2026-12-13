import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createConfederation, createSimulation, createState, removeTemporaryDatabase, run } from './warBattleTestHarness.js';

const { CABINET_DECISION_EXECUTORS } = await import('../src/services/government/cabinetDecisionExecutors.js');

// REQ-SW-720: izvrsenje pristupa KF odbija drzavu druge nacije u miru (BALKANIKA: Rumunija u SFRJ), bez obzira na put.
async function scenario() {
  const simulationId = await createSimulation(`Kin-${Date.now()}-${Math.random()}`);
  const republic = await createState(simulationId, 'SR Srbija', 100);
  const confederationId = await createConfederation(simulationId, 'SFR Jugoslavija', [republic]);
  const candidate = await createState(simulationId, 'SR Rumunija', 100);
  const join = (memberId) => CABINET_DECISION_EXECUTORS.confederation_join(simulationId, {
    stateId: confederationId, payload: { memberId, memberName: 'Kandidat', contributionPercent: 10 }
  });
  const isMember = async (memberId) => (await all(
    'SELECT 1 FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, memberId]
  )).length === 1;
  return { simulationId, republic, candidate, join, isMember };
}

test('druga nacija u miru: pristup se odbija i clanstvo ne nastaje', async () => {
  const { candidate, join, isMember } = await scenario();
  await run('UPDATE simulation_states SET nationality_id = NULL WHERE id = ?;', [candidate]);
  await assert.rejects(join(candidate), /druge nacije/);
  assert.equal(await isMember(candidate), false);
});

test('ista nacija kao clanica KF: pristup prolazi', async () => {
  const { simulationId, republic, candidate, join, isMember } = await scenario();
  await run('UPDATE simulation_states SET nationality_id = (SELECT nationality_id FROM simulation_states WHERE id = ?) WHERE id = ?;', [republic, candidate]);
  // Bez dobrih odnosa clanica ne glasa za prijem (REQ-SW-733).
  await assert.rejects(join(candidate), /treba 1/);
  await run('INSERT INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, 60);', [simulationId, republic, candidate]);
  await join(candidate);
  assert.equal(await isMember(candidate), true);
});

test.after(removeTemporaryDatabase);
