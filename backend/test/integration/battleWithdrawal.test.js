import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addBattleReinforcementRecords,
  all,
  buildWarScenario,
  createStandardBattle,
  removeTemporaryDatabase,
  run,
  strongTank,
  weakTank,
  withdrawBattleUnitRecords
} from '../helpers/warBattleTestHarness.js';

async function lastBattleId() {
  return (await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1;'))[0].id;
}

async function addAttackerReserve(scenario) {
  const reserveGroup = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name) VALUES (?, ?, NULL, 'unit', 'Druga brigada');",
    [scenario.simulationId, scenario.attackerForce.armyId]
  );
  await run(
    `
      INSERT INTO simulation_army_weapon_stacks
        (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity, purchase_year)
      VALUES (?, ?, ?, 'Tenk rezerve', 'tanks', 45, 35, 90, 1000, 4, 1950);
    `,
    [scenario.simulationId, scenario.attackerForce.armyId, Number(reserveGroup.lastID)]
  );

  return Number(reserveGroup.lastID);
}

test('izabrana jedinica moze da se povuce, oslobodi lock i ne menja preostalo naoruzanje', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  const battleId = await lastBattleId();
  const reserveGroupId = await addAttackerReserve(scenario);
  const reinforced = await addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [reserveGroupId]
  });
  const withdrawn = await withdrawBattleUnitRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [scenario.attackerForce.groupId],
    expectedVersion: reinforced.battle.version
  });

  assert.equal(withdrawn.battle.status, 'active');
  assert.equal(withdrawn.attacker.remainingQuantity, 4);
  assert.equal(
    withdrawn.attacker.engagements.find((entry) => entry.groupId === scenario.attackerForce.groupId).releaseReason,
    'voluntary_withdrawal'
  );

  const reengaged = await addBattleReinforcementRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [scenario.attackerForce.groupId],
    expectedVersion: withdrawn.battle.version
  });
  assert.equal(reengaged.attacker.engagements.filter((entry) => entry.status === 'active').length, 2);
});

test('povlacenje poslednje jedinice ponistava neodrzivi teritorijalni dobitak', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario, { targetTerritory: 20, backlineTerritory: 20 });

  const battleId = await lastBattleId();
  await run('UPDATE simulation_battles SET front_position = 4 WHERE id = ?;', [battleId]);

  const detail = await withdrawBattleUnitRecords(scenario.simulationId, scenario.warId, battleId, {
    side: 'attacker',
    groupIds: [scenario.attackerForce.groupId],
    expectedVersion: 1
  });

  assert.equal(detail.battle.status, 'completed');
  assert.equal(detail.battle.completionReason, 'attacker_withdrawal');
  assert.equal(detail.battle.territoryTransfer, 0);
  assert.equal(detail.battle.frontPosition, 0);
  assert.equal(detail.attacker.engagements[0].releaseReason, 'voluntary_withdrawal');
  assert.equal(detail.defender.engagements[0].releaseReason, 'battle_completed');
});

test.after(removeTemporaryDatabase);
