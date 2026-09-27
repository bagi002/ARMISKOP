import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createStandardBattle,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  strongTank,
  weakTank
} from './warBattleTestHarness.js';

const { convertSimulationArmyGroupTypeRecord } = await import('../src/services/simulationArmyStructureService.js');

async function convertAttackerUnit(scenario, split) {
  const [stack] = await all('SELECT id FROM simulation_army_weapon_stacks WHERE group_id = ?;', [scenario.attackerForce.groupId]);
  return convertSimulationArmyGroupTypeRecord(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId, {
    targetType: 'holding',
    units: split.map((quantity, index) => ({ name: `Bataljon ${index + 1}`, stacks: [{ stackId: stack.id, quantity }] }))
  });
}

test('angazovana jedinica pretvorena u holding: bitku nastavljaju sve njene nove jedinice', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const { createdBattleId } = await createStandardBattle(scenario);
  const before = await getBattleDetailRecord(scenario.simulationId, scenario.warId, createdBattleId);

  const army = await convertAttackerUnit(scenario, [6, 4]);

  const holding = army.groups.find((group) => group.id === scenario.attackerForce.groupId);
  assert.equal(holding.type ?? holding.groupType, 'holding');
  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, createdBattleId);
  const active = battle.attacker.engagements.filter((engagement) => engagement.status === 'active');
  const released = battle.attacker.engagements.filter((engagement) => engagement.status === 'released');
  assert.deepEqual(active.map((engagement) => engagement.groupName).sort(), ['Bataljon 1', 'Bataljon 2']);
  assert.equal(released.length, 1);
  assert.equal(released[0].releaseReason, 'converted_to_holding');
  assert.equal(battle.attacker.remainingQuantity, before.attacker.remainingQuantity);
  assert.equal(battle.status ?? battle.battle?.status, 'active');

  await executeSimulationNextTurn(scenario.simulationId);
  const [round] = await all('SELECT id FROM simulation_battle_rounds WHERE battle_id = ?;', [createdBattleId]);
  assert.ok(round, 'krug se odigrava sa novim jedinicama holdinga');
});

test('angazovana jedinica ne moze postati holding bez nove jedinice koja nastavlja borbu', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);

  await assert.rejects(() => convertAttackerUnit(scenario, []), /bar jednu novu jedinicu/);
});
