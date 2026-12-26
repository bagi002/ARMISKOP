import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, createUprisingPatron, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { launchUprisingRecord } = await import('../../src/services/simulationUprisingService.js');
const { createSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');

// Sever stvarno drzi sve celije Juga: Jug postaje vlada u egzilu i moze podici ustanak protiv Severa.
async function occupyAll(simulationId, fromStateId, toStateId) {
  const map = await findSimulationMap(simulationId);
  map.holders = map.holders.map((holder) => (holder === fromStateId ? toStateId : holder));
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
}

async function createConfederation(simulationId, memberIds) {
  const { lastID } = await run(
    'INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation) VALUES (?, ?, 0, 0, 1);',
    [simulationId, 'Konfederacija']
  );
  for (const memberId of memberIds) {
    await run(
      'INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 0);',
      [simulationId, lastID, memberId]
    );
  }
  return Number(lastID);
}

async function participantIds(warId) {
  const rows = await all('SELECT state_id FROM simulation_war_participants WHERE war_id = ? ORDER BY state_id;', [warId]);
  return rows.map((row) => Number(row.state_id));
}

test('ustanak protiv clanice ne uvodi konfederaciju u rat (REQ-SW-801)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await occupyAll(simulationId, jugId, severId);
  const confederationId = await createConfederation(simulationId, [severId]);

  const patronId = await createUprisingPatron(simulationId, jugId, severId);
  const { decisionId } = await launchUprisingRecord(simulationId, jugId, { targetStateId: severId });
  await answerPendingDecision(simulationId, patronId, decisionId, 'confirm');
  const [{ war_id: warId }] = await all('SELECT war_id FROM simulation_uprisings WHERE simulation_id = ?;', [simulationId]);
  const ids = await participantIds(warId);
  assert.deepEqual(ids, [severId, jugId].sort((left, right) => left - right));
  assert.equal(ids.includes(confederationId), false);
});

test('obican napad na clanicu i dalje uvodi konfederaciju u rat (REQ-SW-735)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const confederationId = await createConfederation(simulationId, [severId]);

  const warId = await createSimulationWar(simulationId, {
    name: 'Napad', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [jugId], sideBParticipantIds: [severId]
  });
  assert.equal((await participantIds(warId)).includes(confederationId), true);
});
