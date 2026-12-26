import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { countTypes, planConsolidationForScope, planConsolidationForUnit } from '../../src/models/armyWeaponConsolidationPolicy.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { consolidateSimulationArmyWeapons } = await import('../../src/repositories/simulationArmyWeaponConsolidationRepository.js');

const typeInfo = new Map([['A', { name: 'A', points: 5 }], ['B', { name: 'B', points: 4 }], ['C', { name: 'C', points: 3 }]]);
const unit = (id, entries) => ({ id, types: new Map(entries) });
const quantities = (units) => units.map((entry) => [...entry.types.values()].reduce((sum, value) => sum + value, 0));

test('plan za cijeli skup grupise tipove i cuva kolicinu po jedinici', () => {
  const units = [unit(1, [['A', 5], ['B', 5]]), unit(2, [['A', 5], ['B', 5]])];
  const planned = planConsolidationForScope(units, typeInfo);
  assert.deepEqual(quantities(planned), [10, 10]);
  assert.equal(countTypes(planned), 2);
  assert.deepEqual([...planned[0].types], [['A', 10]]);
  assert.deepEqual([...planned[1].types], [['B', 10]]);
  assert.deepEqual(planConsolidationForScope(planned, typeInfo).map((entry) => [...entry.types]), planned.map((entry) => [...entry.types]));
});

test('plan za jednu jedinicu uzima najzastupljeniji tip od ostalih, komad za komad', () => {
  const units = [unit(1, [['A', 2], ['B', 2], ['C', 2]]), unit(2, [['A', 10]]), unit(3, [['B', 4], ['C', 4]])];
  const planned = planConsolidationForUnit(1, units, typeInfo);
  assert.equal(planned[0].types.size, 1);
  assert.deepEqual(quantities(planned), [6, 10, 8]);
  const total = (key) => planned.reduce((sum, entry) => sum + (entry.types.get(key) ?? 0), 0);
  assert.deepEqual([total('A'), total('B'), total('C')], [12, 6, 6]);
});

test('jedinica koja vec ima jedan tip ostaje nepromijenjena', () => {
  const units = [unit(1, [['B', 6]]), unit(2, [['A', 20]])];
  const planned = planConsolidationForUnit(1, units, typeInfo);
  assert.deepEqual([...planned[0].types], [['B', 6]]);
  assert.deepEqual([...planned[1].types], [['A', 20]]);
});

async function addStack(simulationId, armyId, groupId, name, attack, quantity, category = 'small_arms') {
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, ?, ?, ?, ?, 10, 1, ?, 2030, 1);`,
    [simulationId, armyId, groupId, name, category, attack, attack, quantity]
  );
}

async function createArmyWithUnits(count) {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const armyId = Number(army.id);
  for (let index = 0; index < count; index += 1) {
    await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100 });
  }
  const units = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0 ORDER BY id;", [armyId]);
  return { simulationId, armyId, unitIds: units.map((row) => Number(row.id)) };
}

async function typeCounts(groupId) {
  const rows = await all('SELECT name, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY name ORDER BY name;', [groupId]);
  return rows.map((row) => [row.name, Number(row.quantity)]);
}

async function totalByName(armyId) {
  const rows = await all('SELECT name, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE army_id = ? GROUP BY name ORDER BY name;', [armyId]);
  return rows.map((row) => [row.name, Number(row.quantity)]);
}

test('grupisanje cijele vojske smanjuje broj tipova po jedinici bez promjene kolicina', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(2);
  const [first, second] = unitIds;
  for (const groupId of unitIds) {
    await addStack(simulationId, armyId, groupId, 'AK', 5, 6);
    await addStack(simulationId, armyId, groupId, 'M16', 6, 4);
  }
  const totalsBefore = await totalByName(armyId);
  const { summary } = await consolidateSimulationArmyWeapons(simulationId, armyId);
  assert.equal(summary.typesBefore, 4);
  assert.equal(summary.typesAfter, 3);
  assert.deepEqual(await totalByName(armyId), totalsBefore);
  // Jaci tip (M16) ide prvoj jedinici (isti rang: redom po id-u).
  assert.deepEqual(await typeCounts(first), [['AK', 2], ['M16', 8]]);
  assert.deepEqual(await typeCounts(second), [['AK', 10]]);
});

test('grupisanje jedinice uzima najzastupljeniji tip od drugih jedinica, a njima vraca rijetke', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(2);
  const [target, other] = unitIds;
  await addStack(simulationId, armyId, target, 'AK', 5, 2);
  await addStack(simulationId, armyId, target, 'M16', 6, 2);
  await addStack(simulationId, armyId, target, 'Zastava', 4, 2);
  await addStack(simulationId, armyId, other, 'AK', 5, 20);
  const totalsBefore = await totalByName(armyId);
  await consolidateSimulationArmyWeapons(simulationId, armyId, target);
  assert.deepEqual(await typeCounts(target), [['AK', 6]]);
  assert.deepEqual(await totalByName(armyId), totalsBefore);
  const [{ quantity }] = await all('SELECT SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ?;', [other]);
  assert.equal(Number(quantity), 20);
});

test('grupisanje ne dira Rezervu i druge kategorije ostaju odvojene', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(2);
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  await addStack(simulationId, armyId, unitIds[0], 'AK', 5, 3);
  await addStack(simulationId, armyId, unitIds[1], 'M16', 6, 3);
  await addStack(simulationId, armyId, unitIds[0], 'Tenk', 9, 1, 'tanks');
  await addStack(simulationId, armyId, Number(reserve.id), 'Reserva-puska', 3, 7);
  await consolidateSimulationArmyWeapons(simulationId, armyId);
  assert.deepEqual(await typeCounts(Number(reserve.id)), [['Reserva-puska', 7]]);
  assert.deepEqual(await typeCounts(unitIds[0]), [['M16', 3], ['Tenk', 1]]);
  await assert.rejects(consolidateSimulationArmyWeapons(simulationId, armyId, Number(reserve.id)), /Rezerva/);
});

test('grupisanje skupa cuva raspored po elitnosti: najelitnija jedinica dobija najjaci tip', () => {
  const units = [unit(1, [['A', 5], ['C', 5]]), unit(2, [['A', 5], ['C', 5]])];
  const planned = planConsolidationForScope(units, typeInfo, new Map([[1, 1], [2, 3]]));
  assert.deepEqual([...planned.find((entry) => entry.id === 2).types], [['A', 10]]);
  assert.deepEqual([...planned.find((entry) => entry.id === 1).types], [['C', 10]]);
});
