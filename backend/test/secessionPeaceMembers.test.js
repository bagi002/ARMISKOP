import test from 'node:test';
import assert from 'node:assert/strict';
import { all, createArmyWithUnit, createConfederation, createSimulation, createState, removeTemporaryDatabase, strongTank } from './warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import('../src/services/confederation/independenceService.js');
const { PENDING_DECISION_EXECUTORS } = await import('../src/services/government/pendingDecisionExecutors.js');
const { joinWarParticipants } = await import('../src/repositories/simulationWarParticipantRepository.js');
const { listActiveWarSides } = await import('../src/repositories/premier/premierWarRepository.js');
const { isMemberInSecessionWar } = await import('../src/services/confederation/secessionPeaceService.js');

test.after(removeTemporaryDatabase);

// REQ-SW-763 (Issue #112): mir koji potpise KF vrijedi i za njene clanice; clanica sama ne pregovara.
test('mir konfederacije izvodi iz rata i clanice koje su usle uz nju', async () => {
  const simulationId = await createSimulation('Mir KF');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const bosniaId = await createState(simulationId, 'BiH', 30000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, bosniaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);
  const declared = await declareIndependence(simulationId, croatiaId);
  const { warId } = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  const joined = new Set((await listActiveWarSides(simulationId))[0].sides.A);
  const missing = [serbiaId, bosniaId].filter((id) => !joined.has(id));
  if (missing.length) await joinWarParticipants(simulationId, warId, { side: 'A', participantIds: missing, expectedVersion: undefined });

  const [war] = await listActiveWarSides(simulationId);
  assert.equal(await isMemberInSecessionWar(simulationId, war, bosniaId), true);
  assert.equal(await isMemberInSecessionWar(simulationId, war, federationId), false);
  assert.equal(await isMemberInSecessionWar(simulationId, war, croatiaId), false);

  await PENDING_DECISION_EXECUTORS.peace_offer(simulationId, {
    stateId: croatiaId, stateName: 'Hrvatska',
    payload: {
      warId, fromStateId: federationId, fromStateName: 'SFRJ', ceasefireTurns: 8,
      terms: { template: 'keep_occupied', ceasefireTurns: 8, reparationsPercent: 0, reparationsTurns: 8, reparationsPayer: 'receiver' }
    }
  });
  const rows = await all('SELECT status FROM simulation_war_participants WHERE war_id = ?;', [warId]);
  assert.ok(rows.every((row) => row.status === 'exited'));
  const [row] = await all('SELECT status FROM simulation_wars WHERE id = ?;', [warId]);
  assert.equal(row.status, 'completed');
});
