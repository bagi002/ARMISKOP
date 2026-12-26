import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// Issue #427: mobilizacija u svakom gradu koji je zvanicno nas i koji drzimo (REQ-SW-941, REQ-SW-942).
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord, createSimulationArmyGroupsBulkRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { setArmyBaseCity } = await import('../../src/services/movement/movementActionService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { normalizeCreateGroupPayload } = await import('../../../frontend/src/api/armyStructurePayloads.js');

const unitPayload = (extra = {}) => ({ type: 'unit', parentGroupId: null, unitType: 'infantry', personnel: 100, nameIsAuto: true, ...extra });

async function setup() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const army = await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId: severId });
  const cities = (await all('SELECT id, name, state_id, map_cell, is_capital FROM simulation_cities WHERE simulation_id = ? ORDER BY id;', [simulationId]))
    .map((row) => ({ id: Number(row.id), name: row.name, stateId: Number(row.state_id), cell: Number(row.map_cell), isCapital: Number(row.is_capital) === 1 }));
  const own = cities.filter((city) => city.stateId === severId);
  return {
    simulationId, severId, jugId, armyId: Number(army.id),
    capital: own.find((city) => city.isCapital), other: own.find((city) => !city.isCapital), foreign: cities.find((city) => city.stateId === jugId)
  };
}

// Okupacija: mijenja se drzalac celije grada, zvanicni vlasnik ostaje.
async function occupyCity(simulationId, city, holderId) {
  const map = await findSimulationMap(simulationId);
  map.holders[map.landCells.map(Number).indexOf(city.cell)] = holderId;
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
}

async function unitCells(armyId) {
  const rows = await all("SELECT map_cell FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit' AND is_default = 0 ORDER BY id;", [armyId]);
  return rows.map((row) => (row.map_cell === null ? null : Number(row.map_cell)));
}

test('igrac bira grad, a bez izbora jedinica nastaje u glavnom gradu', async () => {
  const { simulationId, armyId, capital, other } = await setup();
  const army = await createSimulationArmyGroupRecord(simulationId, armyId, unitPayload({ cityId: other.id }));
  assert.ok(army.baseCityOptions.some((city) => city.id === other.id));
  assert.equal(army.baseCityOptions[0].id, capital.id);
  await createSimulationArmyGroupRecord(simulationId, armyId, unitPayload());
  await getSimulationMapRecord(simulationId);
  assert.deepEqual(await unitCells(armyId), [other.cell, capital.cell]);
  await createSimulationArmyGroupsBulkRecord(simulationId, armyId, { ...unitPayload({ cityId: other.id }), count: 2 });
  assert.deepEqual((await unitCells(armyId)).slice(2), [other.cell, other.cell]);
});

test('tudji, okupirani i nas grad pod okupacijom se odbijaju bez stvaranja jedinice', async () => {
  const { simulationId, armyId, severId, jugId, other, foreign } = await setup();
  const attempt = (cityId) => createSimulationArmyGroupRecord(simulationId, armyId, unitPayload({ cityId }));
  await assert.rejects(() => attempt(foreign.id), /ne može mobilisati u gradu/);
  await occupyCity(simulationId, foreign, severId);
  await assert.rejects(() => attempt(foreign.id), /bez okupacije/);
  await assert.rejects(() => setArmyBaseCity(simulationId, armyId, { cityId: foreign.id }), /okupirani grad/);
  await occupyCity(simulationId, other, jugId);
  await assert.rejects(() => attempt(other.id), /bez okupacije/);
  await assert.rejects(() => attempt(99999999), /nije pronađen/);
  await assert.rejects(() => createSimulationArmyGroupsBulkRecord(simulationId, armyId, { ...unitPayload({ cityId: other.id }), count: 2 }), /bez okupacije/);
  assert.equal((await unitCells(armyId)).length, 0);
});

test('okupiran glavni grad: nova jedinica bez izbora nastaje u drugom dozvoljenom gradu', async () => {
  const { simulationId, armyId, severId, jugId, capital, foreign } = await setup();
  await occupyCity(simulationId, capital, jugId);
  await occupyCity(simulationId, foreign, severId);
  // I zaostali bazni grad u okupiranom tudjem gradu se preskace.
  await run('UPDATE simulation_armies SET base_city_id = ? WHERE id = ?;', [foreign.id, armyId]);
  const army = await createSimulationArmyGroupRecord(simulationId, armyId, unitPayload());
  await getSimulationMapRecord(simulationId);
  const [cell] = await unitCells(armyId);
  assert.notEqual(cell, foreign.cell);
  const allowed = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND map_cell = ?;', [simulationId, cell]);
  assert.ok(army.baseCityOptions.some((city) => city.id === Number(allowed[0].id)));
});

test('jedinica u zoni Rezerve ne moze dobiti grad', async () => {
  const { simulationId, armyId, other } = await setup();
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  await run("UPDATE simulation_army_groups SET group_type = 'holding' WHERE id = ?;", [reserve.id]);
  await assert.rejects(() => createSimulationArmyGroupRecord(simulationId, armyId, unitPayload({ parentGroupId: Number(reserve.id), personnel: 0, cityId: other.id })), /Rezerve nema položaj|ljudi/);
});

test('forma salje grad samo za novu jedinicu', () => {
  assert.equal(normalizeCreateGroupPayload({ name: 'A', type: 'unit', cityId: '7' }).cityId, 7);
  assert.equal('cityId' in normalizeCreateGroupPayload({ name: 'A', type: 'unit', cityId: '' }), false);
  assert.equal('cityId' in normalizeCreateGroupPayload({ name: 'A', type: 'holding', cityId: 7 }), false);
});
