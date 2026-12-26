import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';
import { addUnit, borderPair, createDeploymentScenario, placeUnit } from '../helpers/alliedDeploymentHarness.js';
import { toCellArea } from '../../../shared/military/formationArea.js';

// Server upisuje sve prostore i sva naređenja pomjerene granice, ili ništa (REQ-SW-1434, Issue #1021).
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { runArmyGroupBatchRecord } = await import('../../src/services/simulationArmyGroupBatchService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');

async function createScenario() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [{ id: armyId }] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const add = async (parentGroupId, type) => {
    await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId, type, name: '', nameIsAuto: true, ...(type === 'unit' ? { unitType: 'infantry', personnel: 100 } : {}) });
    return Number((await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]))[0].id);
  };
  const division = await add(null, 'holding');
  const [west, east] = [await add(division, 'holding'), await add(division, 'holding')];
  const [first, second] = [await add(west, 'unit'), await add(east, 'unit')];
  const { map, cities } = await getSimulationMapRecord(simulationId);
  const own = map.landCells.map(Number).filter((_cell, index) => Number(map.holders[index]) === stateId);
  const foreign = map.landCells.map(Number).find((_cell, index) => Number(map.holders[index]) !== stateId);
  const city = cities.find((entry) => Number(entry.stateId) === stateId);
  const cityCells = new Set(cities.map((entry) => Number(entry.cell)));
  const land = own.filter((cell) => !cityCells.has(cell));
  await placeUnit(first, land[0]);
  await placeUnit(second, land[1]);
  const half = Math.floor(own.length / 2);
  const send = (areas, orders = []) => runArmyGroupBatchRecord(simulationId, armyId, { action: 'borders', areas: areas.map(([groupId, cells]) => ({ groupId, area: toCellArea(cells) })), orders });
  const read = async (id) => (await all('SELECT map_area, map_order FROM simulation_army_groups WHERE id = ?;', [id]))[0];
  return { simulationId, stateId, armyId, division, west, east, first, second, own, foreign, city, land, left: own.slice(0, half), right: own.slice(half), send, read };
}

test('potvrda upisuje oba prostora i izdaje naređenja jedinicama', async () => {
  const s = await createScenario();
  const army = await s.send([[s.west, s.left], [s.east, s.right]], [
    { groupId: s.first, type: 'garrison', targetCityId: s.city.id }, { groupId: s.second, type: 'move', targetCell: s.land[4] }
  ]);
  assert.deepEqual(army.batch, { applied: 2, skipped: 0 });
  assert.deepEqual(army.groups.find((group) => group.id === s.west).mapArea, toCellArea(s.left));
  const order = JSON.parse((await s.read(s.first)).map_order);
  assert.deepEqual([order.type, order.issuedBy], ['garrison', 'player']);
  assert.equal(JSON.parse((await s.read(s.second)).map_order).type, 'move');
});

test('ako jedno naređenje ne može, ne ostaje ni prostor ni prvo naređenje', async () => {
  const s = await createScenario();
  const areas = [[s.west, s.left], [s.east, s.right]];
  const good = { groupId: s.first, type: 'garrison', targetCityId: s.city.id };
  const assertUntouched = async () => {
    for (const id of [s.west, s.east, s.first, s.second]) assert.deepEqual(await s.read(id), { map_area: null, map_order: null });
  };
  await assert.rejects(() => s.send(areas, [good, { groupId: s.second, type: 'garrison', targetCityId: 999999 }]), /ne može na svoje mjesto/);
  await assertUntouched();
  await assert.rejects(() => s.send(areas, [good, { groupId: s.west, type: 'garrison', targetCityId: s.city.id }]), /samo jedinici/);
  await assertUntouched();
});

test('server odbija preklapanje, tuđu teritoriju, praznu i pogrešnu formaciju', async () => {
  const s = await createScenario();
  await assert.rejects(() => s.send([[s.west, s.left], [s.east, [...s.right, s.left[0]]]]), /preklapaju/);
  await assert.rejects(() => s.send([[s.west, s.left], [s.east, [...s.right, s.foreign]]]), /izlazi van teritorije/);
  await assert.rejects(() => s.send([[s.west, s.left], [s.east, []]]), /bez prostora/);
  await assert.rejects(() => s.send([[s.west, s.left]]), /bar dvije formacije/);
  await assert.rejects(() => s.send([[s.west, s.left], [s.first, s.right]]), /zadaje formaciji/);
  await assert.rejects(() => s.send([[s.west, s.left], [s.west, s.right]]), /ID grupe|ponavlja|dva puta|više puta/i);
  await assert.rejects(() => s.send([[s.west, s.left], [s.east, s.right]], [{ groupId: s.first, type: 'attack', targetCityId: 1 }]), /Nepoznato naređenje/);
  assert.equal((await s.read(s.west)).map_area, null);
});

test('divizija smije pokriti svoje brigade, a pomjerena granica divizije briše ranije prostore ispod nje', async () => {
  const s = await createScenario();
  await s.send([[s.division, s.own], [s.west, s.left], [s.east, s.right]]);
  assert.ok((await s.read(s.division)).map_area && (await s.read(s.west)).map_area && (await s.read(s.east)).map_area);
  await createSimulationArmyGroupRecord(s.simulationId, s.armyId, { parentGroupId: null, type: 'holding', name: 'Druga', nameIsAuto: false });
  const [{ id: other }] = await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [s.armyId]);
  await s.send([[s.division, s.left], [Number(other), s.right]]);
  assert.equal((await s.read(s.west)).map_area, null);
  assert.equal((await s.read(s.east)).map_area, null);
});

test('jedinica u bici ne mijenja mjesto, pa se ni granice ne upisuju', async () => {
  const { simulationId, severId, jugId } = await createDeploymentScenario();
  const { armyId, groupId } = await addUnit(simulationId, severId);
  const enemy = await addUnit(simulationId, jugId);
  const { left, right } = await borderPair(simulationId, severId, jugId);
  await placeUnit(groupId, left);
  await placeUnit(enemy.groupId, right);
  await executeSimulationNextTurn(simulationId);
  assert.ok((await all("SELECT id FROM simulation_battle_engagements WHERE group_id = ? AND status = 'active';", [groupId])).length, 'jedinica je u bici');
  const brigades = [];
  for (const name of ['Prva', 'Druga']) {
    await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId: null, type: 'holding', name, nameIsAuto: false });
    brigades.push(Number((await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]))[0].id));
  }
  const { map, cities } = await getSimulationMapRecord(simulationId);
  const own = map.landCells.map(Number).filter((_cell, index) => Number(map.holders[index]) === severId);
  const areas = [own.slice(0, 5), own.slice(5, 10)].map((cells, index) => ({ groupId: brigades[index], area: toCellArea(cells) }));
  const orders = [{ groupId, type: 'garrison', targetCityId: cities.find((city) => Number(city.stateId) === severId).id }];
  await assert.rejects(() => runArmyGroupBatchRecord(simulationId, armyId, { action: 'borders', areas, orders }), /je u bici/);
  assert.deepEqual(await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND map_area IS NOT NULL;', [armyId]), []);
});
