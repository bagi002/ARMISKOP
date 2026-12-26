import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, createUprisingPatron, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { loadPlanningWeaponRoom } = await import('../../src/services/exile/guerrillaWeaponRoom.js');

async function occupyAll(simulationId, fromStateId, toStateId) {
  const map = await findSimulationMap(simulationId);
  map.holders = map.holders.map((holder) => (holder === fromStateId ? toStateId : holder));
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
}

async function createArmy(simulationId, stateId) {
  const { lastID } = await run(
    `INSERT INTO simulation_armies (simulation_id, state_id, name) VALUES (?, ?, 'Vojska');`,
    [simulationId, stateId]
  );
  return Number(lastID);
}

async function countUnits(armyId) {
  const [row] = await all(
    `SELECT COUNT(*) AS cnt FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND COALESCE(is_default, 0) = 0;`,
    [armyId]
  );
  return Number(row.cnt);
}

test('osvojena drzava u egzilu formira jedinicu direktno i planira puske bez odobrenja (REQ-SW-831, REQ-SW-764)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await occupyAll(simulationId, jugId, severId);
  const armyId = await createArmy(simulationId, jugId);

  const room = await loadPlanningWeaponRoom(simulationId, jugId);
  assert.equal(room.guerrilla, true);

  const created = await createSimulationArmyGroupRecord(simulationId, armyId, {
    type: 'unit', unitType: 'infantry', personnel: 100, nameIsAuto: true
  });
  assert.equal(created.formationRequest, undefined);
  assert.equal(await countUnits(armyId), 1);
});

test('sponzorisana vlada u egzilu trazi odobrenje maticne drzave za formiranje jedinice (REQ-SW-831)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await occupyAll(simulationId, jugId, severId);
  const patronId = await createUprisingPatron(simulationId, jugId, severId);
  const armyId = await createArmy(simulationId, jugId);

  const result = await createSimulationArmyGroupRecord(simulationId, armyId, {
    type: 'unit', unitType: 'infantry', personnel: 100, nameIsAuto: true
  });
  assert.equal(result.formationRequest?.pending, true);
  assert.equal(result.formationRequest?.patron?.stateId, patronId);
  assert.equal(await countUnits(armyId), 0);

  await answerPendingDecision(simulationId, patronId, result.formationRequest.decisionId, 'confirm');
  assert.equal(await countUnits(armyId), 1);
});
