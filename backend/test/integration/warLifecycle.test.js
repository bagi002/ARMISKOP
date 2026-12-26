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
  getBattleDetailRecord,
  getWarDetailRecord,
  removeTemporaryDatabase,
  run,
  staffUnit,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

async function playTurnsUntilWarEnds(scenario, maxTurns = 6) {
  for (let turn = 0; turn < maxTurns; turn += 1) {
    await executeSimulationNextTurn(scenario.simulationId);
    const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

    if (detail.war.status === 'completed') {
      return detail;
    }
  }

  return getWarDetailRecord(scenario.simulationId, scenario.warId);
}

test('rat sa dve strane se kreira i vraca detalj sa obe strane', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);

  assert.equal(detail.war.status, 'active');
  assert.equal(detail.sides.A.participants.length, 1);
  assert.equal(detail.sides.B.participants.length, 1);
  assert.equal(detail.war.durationMonths, 0);
});

test('angazovana jedinica zadrzava zivo naoruzanje i strukturu tokom bitke', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  // Oklopna jedinica sa 200 naoruzanih vojnika ima mjesta za 20 tenkova (REQ-SW-317, REQ-SW-345).
  await staffUnit(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId);
  const created = await createStandardBattle(scenario);

  const lockedStack = (
    await all("SELECT id FROM simulation_army_weapon_stacks WHERE group_id = ? AND category = 'tanks';", [scenario.attackerForce.groupId])
  )[0];
  const marketWeapon = await run(
    `
      INSERT INTO simulation_market_weapons
        (simulation_id, name, category, attack, defense, health, price, listed_year, listed_month)
      VALUES (?, 'Tenk pojacanja', 'tanks', 120, 50, 110, 1000, 1950, 1);
    `,
    [scenario.simulationId]
  );
  const {
    convertSimulationArmyGroupTypeRecord,
    createSimulationArmyGroupRecord,
    retireSimulationArmyWeaponStackRecord,
    updateSimulationArmyGroupRecord
  } = await import('../../src/services/simulationArmyStructureService.js');

  await retireSimulationArmyWeaponStackRecord(scenario.simulationId, scenario.attackerForce.armyId, lockedStack.id, {
    quantity: 1
  });
  // Predaja iz ugovora (REQ-SW-164) upisuje stack istim pomocnim servisom; direktna kupovina je uklonjena.
  const { resolveStackMergeSignature, upsertWeaponStackInGroup } = await import('../../src/repositories/simulationArmyStructureWriteHelpers.js');
  await upsertWeaponStackInGroup(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId, resolveStackMergeSignature({
    market_weapon_id: Number(marketWeapon.lastID), name: 'Tenk pojacanja', category: 'tanks', attack: 120, defense: 50, health: 110,
    price: 1000, base_attack: 120, base_defense: 50, base_health: 110, purchase_year: 1950, purchase_month: 1, refit_months: 0, modernization_level: 0
  }), 2);
  const restructuredArmy = await createSimulationArmyGroupRecord(
    scenario.simulationId,
    scenario.attackerForce.armyId,
    { name: 'Operativna grupa', type: 'holding', parentGroupId: null }
  );
  const operationalGroup = restructuredArmy.groups.find((group) => group.name === 'Operativna grupa');
  assert.ok(operationalGroup);
  await updateSimulationArmyGroupRecord(
    scenario.simulationId,
    scenario.attackerForce.armyId,
    scenario.attackerForce.groupId,
    { name: 'Preimenovana brigada', parentGroupId: operationalGroup.id }
  );

  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, created.createdBattleId);

  // 10 tenkova - 1 povucen + 2 pojacanja, uz 200 pusaka jedinice.
  assert.equal(battle.attacker.remainingQuantity, 211);
  assert.equal(battle.attacker.engagements[0].groupName, 'Preimenovana brigada');
  assert.equal(battle.attacker.engagements[0].initialStacks.find((stack) => stack.category === 'tanks').initialQuantity, 10);

  await assert.rejects(
    () =>
      convertSimulationArmyGroupTypeRecord(
        scenario.simulationId,
        scenario.attackerForce.armyId,
        scenario.attackerForce.groupId,
        { targetType: 'holding', units: [] }
      ),
    /mora dobiti bar jednu novu jedinicu koja nastavlja borbu/
  );

  await assert.rejects(() => deleteSimulationStateRecord(scenario.simulationId, scenario.attackerStateId), /učestvuje u ratu/);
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
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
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
  const detail = await playTurnsUntilWarEnds(scenario);

  assert.ok(detail.completedBattles[0].roundsPlayed > 1, 'granica gubitaka produžava uništenje na više krugova');
  assert.equal(detail.war.status, 'completed');
  assert.equal(detail.war.completionReason, 'side_destroyed');
  assert.equal(detail.activeBattles.length, 0);
});

test.after(removeTemporaryDatabase);
