import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord, createSimulationArmyGroupsBulkRecord } = await import('../../src/services/simulationArmyStructureService.js');

async function setup() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [army] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const armyId = Number(army.id);
  await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'holding', name: 'Brigada', nameIsAuto: false });
  const [holding] = await all("SELECT id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'holding';", [armyId]);
  return { simulationId, armyId, holdingId: Number(holding.id) };
}

const units = (armyId) => all("SELECT name, unit_type, personnel FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0 ORDER BY id;", [armyId]);

test('grupno kreiranje pravi vise jedinica po sablonu sa rednim brojevima', async () => {
  const { simulationId, armyId, holdingId } = await setup();
  await createSimulationArmyGroupsBulkRecord(simulationId, armyId, { parentGroupId: holdingId, count: 3, unitType: 'infantry', personnel: 100 });
  const rows = await units(armyId);
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map((row) => row.name)).size, 3, 'nazivi su razliciti (redni brojevi)');
  assert.ok(rows.every((row) => row.unit_type === 'infantry' && Number(row.personnel) === 100));
});

test('grupno kreiranje odbija neispravan broj i ne pravi nista', async () => {
  const { simulationId, armyId, holdingId } = await setup();
  for (const count of [0, 21, 1.5, 'x']) {
    await assert.rejects(() => createSimulationArmyGroupsBulkRecord(simulationId, armyId, { parentGroupId: holdingId, count, unitType: 'infantry', personnel: 100 }), /Broj jedinica/);
  }
  assert.equal((await units(armyId)).length, 0);
});

test('grupno kreiranje je atomsko: neispravan sablon ne ostavlja jedinice', async () => {
  const { simulationId, armyId, holdingId } = await setup();
  await assert.rejects(() => createSimulationArmyGroupsBulkRecord(simulationId, armyId, { parentGroupId: holdingId, count: 2, unitType: 'infantry', personnel: 999999999 }));
  assert.equal((await units(armyId)).length, 0);
});

test('grupno kreiranje primjenjuje rang iz sablona na sve jedinice', async () => {
  const { simulationId, armyId, holdingId } = await setup();
  await createSimulationArmyGroupsBulkRecord(simulationId, armyId, { parentGroupId: holdingId, count: 2, unitType: 'infantry', personnel: 100, eliteLevel: 3 });
  const rows = await all("SELECT elite_level FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0;", [armyId]);
  assert.deepEqual(rows.map((row) => Number(row.elite_level)), [3, 3]);
});
