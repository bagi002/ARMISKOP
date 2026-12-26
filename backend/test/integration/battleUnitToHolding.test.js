import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createStandardBattle,
  executeSimulationNextTurn,
  getBattleDetailRecord,
  staffUnit,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

const { convertSimulationArmyGroupTypeRecord } = await import('../../src/services/simulationArmyStructureService.js');

// Oklopna jedinica od 200 naoruzanih vojnika dijeli se na jedinice od 100 ljudi sa po 100 pusaka.
async function convertAttackerUnit(scenario, split) {
  const stackOf = async (category) => (await all(
    'SELECT id FROM simulation_army_weapon_stacks WHERE group_id = ? AND category = ?;', [scenario.attackerForce.groupId, category]
  ))[0];
  const tanks = await stackOf('tanks');
  const rifles = await stackOf('small_arms');
  return convertSimulationArmyGroupTypeRecord(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId, {
    targetType: 'holding',
    units: split.map((quantity, index) => ({
      name: `Bataljon ${index + 1}`,
      unitType: 'armored',
      personnel: 200 / split.length,
      stacks: [{ stackId: rifles.id, quantity: 200 / split.length }, { stackId: tanks.id, quantity }]
    }))
  });
}

test('angazovana jedinica pretvorena u holding: bitku nastavljaju sve njene nove jedinice', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await staffUnit(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId);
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
  await staffUnit(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId);
  await createStandardBattle(scenario);

  await assert.rejects(() => convertAttackerUnit(scenario, []), /bar jednu novu jedinicu/);
});

// REQ-SW-514: zbir ljudi novih jedinica je proizvoljan dok nije manji od izvornog; visak se regrutuje
// (scenario nema stanovnika, pa regrutacija viska ponistava cijelo pretvaranje).
test('pretvaranje u holding: manje ljudi se odbija, visak ide na regrutaciju', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await staffUnit(scenario.simulationId, scenario.attackerForce.armyId, scenario.attackerForce.groupId);
  const { armyId, groupId } = scenario.attackerForce;
  const rows = await all('SELECT id, category, quantity FROM simulation_army_weapon_stacks WHERE group_id = ?;', [groupId]);
  const rifles = rows.find((row) => row.category === 'small_arms');
  const others = rows.filter((row) => row !== rifles).map((row) => ({ stackId: row.id, quantity: Number(row.quantity) }));
  const convert = (personnel) => {
    let riflesLeft = Number(rifles.quantity);
    const units = personnel.map((count, index) => {
      const quantity = Math.min(count, riflesLeft);
      riflesLeft -= quantity;
      return { unitType: 'armored', personnel: count, stacks: [{ stackId: rifles.id, quantity }, ...(index === 0 ? others : [])] };
    });
    return convertSimulationArmyGroupTypeRecord(scenario.simulationId, armyId, groupId, { targetType: 'holding', units });
  };
  await assert.rejects(() => convert([100, 50]), /ne smije biti manji/);
  await assert.rejects(() => convert([150, 250]), /regrutaciju \(potrebno 200/);
  const [unit] = await all('SELECT group_type, personnel FROM simulation_army_groups WHERE id = ?;', [groupId]);
  assert.deepEqual({ ...unit }, { group_type: 'unit', personnel: 200 });
  const army = await convert([120, 80]);
  const children = army.groups.filter((group) => Number(group.parentId ?? group.parentGroupId) === groupId);
  assert.deepEqual(children.map((group) => group.personnel).sort((a, b) => a - b), [80, 120]);
});
