import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { pullSimulationArmyGroupFromLessElite, resortSimulationArmyByElite, setSimulationArmyGroupEliteLevel } = await import('../../src/repositories/simulationArmyEliteSwapRepository.js');
const { planCapacityAwareDistribution } = await import('../../src/repositories/simulationArmyCapacityRepository.js');
const { fillByEliteTiers } = await import('../../../shared/weapons/unitElitePolicy.js');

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

test('jedinica uzima najbolje naoruzanje iz svih nizih nivoa, a ne dira jedinice vise ili iste elitnosti', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(4);
  const [top, mid, low, other] = unitIds;
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, top, 3);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, mid, 2);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, other, 4);
  await addRifles(simulationId, armyId, mid, 'Srednja puska', 30, 50);
  await addRifles(simulationId, armyId, low, 'Slaba puska', 10, 50);
  await addRifles(simulationId, armyId, other, 'Gardijska puska', 90, 50);
  await addRifles(simulationId, armyId, top, 'Pocetna puska', 1, 50);

  await pullSimulationArmyGroupFromLessElite(simulationId, armyId, top);

  assert.deepEqual(await rifleTotals(top), [['Srednja puska', 50]], 'bolje iz nize rangiranih, ne iz visih');
  assert.deepEqual(await rifleTotals(mid), [['Pocetna puska', 50]]);
  assert.deepEqual(await rifleTotals(other), [['Gardijska puska', 50]], 'visi nivo se ne dira');
  assert.deepEqual(await rifleTotals(low), [['Slaba puska', 50]]);
});

test('presortiranje cijele vojske daje najelitnijoj najbolje, pa redom, bez promjene broja komada', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(4);
  const [gardijska, elitna, veteranska, redovna] = unitIds;
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, gardijska, 4);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, elitna, 3);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, veteranska, 2);
  // Namjerno obrnut raspored: najbolje naoruzanje je kod najmanje elitne jedinice.
  await addRifles(simulationId, armyId, gardijska, 'P10', 10, 40);
  await addRifles(simulationId, armyId, elitna, 'P20', 20, 40);
  await addRifles(simulationId, armyId, veteranska, 'P30', 30, 40);
  await addRifles(simulationId, armyId, redovna, 'P40', 40, 40);

  const army = await resortSimulationArmyByElite(simulationId, armyId);

  assert.ok(army);
  assert.deepEqual(await rifleTotals(gardijska), [['P40', 40]]);
  assert.deepEqual(await rifleTotals(elitna), [['P30', 40]]);
  assert.deepEqual(await rifleTotals(veteranska), [['P20', 40]]);
  assert.deepEqual(await rifleTotals(redovna), [['P10', 40]]);
});

test('presortiranje vojske je potpuno i kad se kolicine ne poklapaju, a jedinice istog nivoa ostaju kakve jesu', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(4);
  const [eliteA, eliteB, regularA, regularB] = unitIds;
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, eliteA, 3);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, eliteB, 3);
  await addRifles(simulationId, armyId, eliteA, 'Slabija', 5, 100);
  await addRifles(simulationId, armyId, eliteB, 'Srednja', 20, 30);
  await addRifles(simulationId, armyId, regularA, 'Najbolja', 60, 50);
  await addRifles(simulationId, armyId, regularB, 'Dobra', 40, 70);

  await resortSimulationArmyByElite(simulationId, armyId);

  const minPoints = async (ids) => Number((await all(
    `SELECT MIN(attack) AS min_attack FROM simulation_army_weapon_stacks WHERE group_id IN (${ids.join(',')}) AND quantity > 0;`
  ))[0].min_attack);
  const maxPoints = async (ids) => Number((await all(
    `SELECT MAX(attack) AS max_attack FROM simulation_army_weapon_stacks WHERE group_id IN (${ids.join(',')}) AND quantity > 0;`
  ))[0].max_attack);
  assert.ok((await minPoints([eliteA, eliteB])) >= (await maxPoints([regularA, regularB])), 'nijedna elitna nema slabije od redovnih');
  for (const unitId of unitIds) {
    const [total] = await all('SELECT SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE group_id = ?;', [unitId]);
    assert.equal(Number(total.quantity), unitId === eliteA ? 100 : unitId === eliteB ? 30 : unitId === regularA ? 50 : 70, 'broj komada po jedinici se ne mijenja');
  }
  await assert.rejects(() => resortSimulationArmyByElite(simulationId, 999999), /nije pronadjena|ne postoji|nije/i);
});

test('holding presortira svoje jedinice naoruzanjem iz manje elitnih jedinica vojske', async () => {
  const { simulationId, armyId, unitIds } = await createArmyWithUnits(2);
  const [donor, member] = unitIds;
  await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'holding', name: 'Korpus', nameIsAuto: false });
  const [holding] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'holding' AND is_default = 0;", [armyId]);
  await run('UPDATE simulation_army_groups SET parent_group_id = ? WHERE id = ?;', [holding.id, member]);
  await setSimulationArmyGroupEliteLevel(simulationId, armyId, member, 2);
  await addRifles(simulationId, armyId, member, 'Stara', 5, 20);
  await addRifles(simulationId, armyId, donor, 'Nova', 50, 20);

  await pullSimulationArmyGroupFromLessElite(simulationId, armyId, Number(holding.id));

  assert.deepEqual(await rifleTotals(member), [['Nova', 20]]);
  assert.deepEqual(await rifleTotals(donor), [['Stara', 20]]);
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
