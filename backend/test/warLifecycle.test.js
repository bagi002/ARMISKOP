import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addWarParticipantRecords,
  all,
  buildWarScenario,
  createPeaceAgreementRecord,
  createStandardBattle,
  createState,
  deleteSimulationStateRecord,
  executeSimulationNextTurn,
  getWarDetailRecord,
  removeTemporaryDatabase,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';

test('rat sa dve strane se kreira i vraca detalj sa obe strane', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.war.status, 'active');
  assert.equal(detail.sides.A.participants.length, 1);
  assert.equal(detail.sides.B.participants.length, 1);
  assert.equal(detail.war.durationMonths, 0);
});

test('ista jedinica ne moze biti angazovana u dve bitke i zakljucana je za izmene', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  const lockedStack = (
    await all('SELECT id FROM simulation_army_weapon_stacks WHERE group_id = ?;', [scenario.attackerForce.groupId])
  )[0];
  const { retireSimulationArmyWeaponStackRecord } = await import('../src/services/simulationArmyStructureService.js');

  await assert.rejects(
    () =>
      retireSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.attackerForce.armyId, lockedStack.id, {
        quantity: 1
      }),
    /angazovana u aktivnoj bitci/
  );

  await assert.rejects(() => deleteSimulationStateRecord(scenario.simulationId, scenario.attackerStateId), /ucestvuje u ratu/);
});

test('sveobuhvatni mirovni sporazum zavrsava rat i sve njegove bitke', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Sporazum o miru',
    description: 'Kraj neprijateljstava.',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId]
  });

  assert.equal(detail.war.status, 'completed');
  assert.equal(detail.war.completionReason, 'peace');
  assert.equal(detail.activeBattles.length, 0);
  assert.equal(detail.peaceAgreements.length, 1);
  assert.equal(detail.peaceAgreements[0].scope, 'comprehensive');
  assert.equal(detail.war.participants.every((participant) => participant.status === 'exited'), true);
});

test('delimicni sporazum koji isprazni jednu stranu zavrsava rat mirom', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const thirdStateId = await createState(scenario.simulationId, 'Treca', 500);

  await addWarParticipantRecords(scenario.simulationId, scenario.warId, { side: 'A', participantIds: [thirdStateId] });

  const withThird = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(withThird.sides.A.participants.length, 2);

  const detail = await createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Izlazak odbrane',
    scope: 'partial',
    signatoryParticipantIds: [],
    exitingParticipantIds: [scenario.defenderParticipantId]
  });

  assert.equal(detail.war.status, 'completed');
  assert.equal(detail.war.completionReason, 'peace');
});

test('potpuno unistenje strane zavrsava rat razlogom side_destroyed', async () => {
  const scenario = await buildWarScenario({
    attackerStacks: [{ name: 'Tenk elitni', category: 'tanks', attack: 400, defense: 200, health: 300, quantity: 6 }],
    defenderStacks: [{ name: 'Stari tenk', category: 'tanks', attack: 5, defense: 1, health: 10, quantity: 3 }]
  });
  await createStandardBattle(scenario);
  await executeSimulationNextTurn(scenario.simulationId);

  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.war.status, 'completed');
  assert.equal(detail.war.completionReason, 'side_destroyed');
  assert.equal(detail.activeBattles.length, 0);
});

test.after(removeTemporaryDatabase);
