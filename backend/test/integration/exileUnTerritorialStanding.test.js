import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { createUnMembershipRequest } = await import('../../src/repositories/simulationUnMembershipCreateRepository.js');
const { finalizeUnMembershipRequest } = await import('../../src/repositories/simulationUnMembershipDecisionRepository.js');
const { reconcileUnTerritorialStanding } = await import('../../src/repositories/simulationUnMembershipExitRepository.js');
const { findActiveUnMembership } = await import('../../src/repositories/simulationUnSharedRepository.js');
const { createSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');

test('UN traži i mir i priznatu teritoriju, uključujući ponovnu provjeru pri glasanju', async () => {
  const simulationId = await createEconomySimulation();
  const exile = await stateIdByName(simulationId, 'Jug');
  const host = await stateIdByName(simulationId, 'Sever');
  const map = await findSimulationMap(simulationId);
  const original = map.holders.findIndex((holder) => holder === exile);
  const occupied = map.holders.findIndex((holder) => holder === host);
  map.holders = map.holders.map((holder) => holder === exile ? host : holder);
  await saveMapOwnership(map);
  await assert.rejects(createUnMembershipRequest(simulationId, { stateId: exile }), /poslije mira/);

  const warId = await createSimulationWar(simulationId, {
    name: 'Ustanak', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [exile], sideBParticipantIds: [host]
  });
  await run(
    `INSERT INTO simulation_uprisings
      (simulation_id, state_id, target_state_id, nationality_state_id, war_id, turn_number, city_ids, cell_count)
     VALUES (?, ?, ?, ?, ?, 0, '[]', 1);`,
    [simulationId, exile, host, exile, warId]
  );
  map.holders[occupied] = exile;
  await saveMapOwnership(map);
  await assert.rejects(createUnMembershipRequest(simulationId, { stateId: exile }), /poslije mira/);
  const request = await run('INSERT INTO simulation_un_membership_requests (simulation_id,state_id) VALUES (?,?);', [simulationId, exile]);
  await finalizeUnMembershipRequest(simulationId, { id: request.lastID, state_id: exile }, 'accepted', {});
  const [resolved] = await all('SELECT status FROM simulation_un_membership_requests WHERE id = ?;', [request.lastID]);
  assert.equal(resolved.status, 'rejected');

  await run("UPDATE simulation_wars SET status='completed', completion_reason='peace' WHERE id=?;", [warId]);
  await assert.rejects(createUnMembershipRequest(simulationId, { stateId: exile }), /priznate teritorije/);
  map.holders[original] = exile;
  await saveMapOwnership(map);
  await createUnMembershipRequest(simulationId, { stateId: exile });
  assert.ok(await findActiveUnMembership(simulationId, exile));

  map.holders = map.holders.map((holder) => holder === exile ? host : holder);
  await saveMapOwnership(map);
  assert.equal(await findActiveUnMembership(simulationId, exile), null);
  await reconcileUnTerritorialStanding(simulationId, { current_year: 2030, current_month: 1 });
  assert.deepEqual(await all('SELECT id FROM simulation_un_memberships WHERE simulation_id=?;', [simulationId]), []);
});
