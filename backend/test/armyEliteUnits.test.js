import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../src/services/simulationArmyStructureService.js');
const { pullSimulationArmyGroupFromLessElite, setSimulationArmyGroupEliteLevel } = await import('../src/repositories/simulationArmyEliteSwapRepository.js');
const { planCapacityAwareDistribution } = await import('../src/repositories/simulationArmyCapacityRepository.js');
const { fillByEliteTiers } = await import('../../shared/weapons/unitElitePolicy.js');

async function addRifles(simulationId, armyId, groupId, name, attack, quantity) {
  await run(
    `INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity,
       purchase_year, purchase_month) VALUES (?, ?, ?, ?, 'small_arms', ?, ?, 10, 1, ?, 2030, 1);`,
    [simulationId, armyId, groupId, name, attack, attack, quantity]
  );
}

async function rifleTotals(groupId) {
  const rows = await all('SELECT name, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ? GROUP BY name ORDER BY name;', [groupId]);
  return rows.map((row) => [row.name, Number(row.quantity)]);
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

test('raspored po elitnosti puni prvo najelitniji nivo, u nivou ravnomjerno', () => {
  const entries = [
    { room: 50, eliteLevel: 1, quantity: 0 },
    { room: 30, eliteLevel: 3, quantity: 0 },
    { room: 30, eliteLevel: 3, quantity: 0 },
    { room: 10, eliteLevel: 2, quantity: 0 }
  ];
  const overflow = fillByEliteTiers(entries, 75);
  assert.deepEqual(entries.map((entry) => entry.quantity), [5, 30, 30, 10]);
  assert.equal(overflow, 0);
});

test('isporuka bez rucne raspodjele ide prvo elitnijoj jedinici', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(2);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, unitIds[1], 4);
  const { plan } = await planCapacityAwareDistribution(simulationId, armyId, unitIds, 'small_arms', 50);
  assert.deepEqual(plan, [{ groupId: unitIds[1], quantity: 50 }]);
});

test('elitna jedinica uzima jace puske iz manje elitnih, a slabije im vraca', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(3);
  const [elite, regular, veteran] = unitIds;
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, elite, 3);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, veteran, 3);
  await addRifles(simulationId, armyId, elite, 'Stara puska', 5, 100);
  await addRifles(simulationId, armyId, regular, 'Nova puska', 30, 60);
  await addRifles(simulationId, armyId, veteran, 'Najbolja puska', 50, 40);

  await pullSimulationArmyGroupFromLessElite(simulationId, armyId, elite);

  assert.deepEqual(await rifleTotals(elite), [['Nova puska', 60], ['Stara puska', 40]]);
  assert.deepEqual(await rifleTotals(regular), [['Stara puska', 60]]);
  assert.deepEqual(await rifleTotals(veteran), [['Najbolja puska', 40]], 'jedinica istog nivoa nije donor');
  await assert.rejects(() => setSimulationArmyGroupEliteLevel(simulationId, armyId, elite, 5), /od 1 do 4/);
});

test('kreiranje jedinice prima rang (eliteLevel), podrazumijevano 1, a neispravan rang odbija', async () => {
  const { simulationId, armyId } = await createArmyWithUnits(0);
  const create = (extra) => createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100, ...extra });
  await create({ eliteLevel: 3 });
  await create({});
  await assert.rejects(() => create({ eliteLevel: 9 }), /Rang jedinice/);
  const rows = await all("SELECT elite_level FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0 ORDER BY id;", [armyId]);
  assert.deepEqual(rows.map((row) => Number(row.elite_level)), [3, 1]);
});
