import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord, upgradeSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');

async function addRifles(simulationId, armyId, groupId, name, attack, quantity) {
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, ?, 'small_arms', ?, ?, 10, 1, ?, 2030, 1);`,
    [simulationId, armyId, groupId, name, attack, attack, quantity]
  );
}

async function rifleTotals(groupId) {
  return all(
    'SELECT name, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY name ORDER BY name;',
    [groupId]
  );
}

test('modernizacija iz Rezerve mijenja slabije puske jacim, komad za komad, i preko holdinga', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const armyId = Number(army.id);
  await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'holding', name: 'Brigada', nameIsAuto: false });
  const [holding] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'holding';", [armyId]);
  await createSimulationArmyGroupRecord(simulationId, armyId, {
    parentGroupId: Number(holding.id), type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100
  });
  const [unit] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0;", [armyId]);
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  await addRifles(simulationId, armyId, Number(unit.id), 'Stara puska', 5, 100);
  await addRifles(simulationId, armyId, Number(reserve.id), 'Nova puska', 30, 60);
  await addRifles(simulationId, armyId, Number(reserve.id), 'Losija puska', 2, 50);

  await upgradeSimulationArmyGroupRecord(simulationId, armyId, Number(holding.id));

  assert.deepEqual((await rifleTotals(Number(unit.id))).map((row) => [row.name, Number(row.quantity)]), [['Nova puska', 60], ['Stara puska', 40]]);
  assert.deepEqual(
    (await rifleTotals(Number(reserve.id))).map((row) => [row.name, Number(row.quantity)]),
    [['Losija puska', 50], ['Stara puska', 60]],
    'slabije od jedinice ostaje u Rezervi, zamijenjene puske idu u Rezervu'
  );
  await upgradeSimulationArmyGroupRecord(simulationId, armyId, Number(unit.id));
  assert.equal((await rifleTotals(Number(unit.id))).reduce((sum, row) => sum + Number(row.quantity), 0), 100, 'broj komada u jedinici se ne mijenja');
});
