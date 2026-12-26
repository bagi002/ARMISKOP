import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { buildAttackUnitPayload, cellOf, describeSkippedUnits, runForGroups } from '../../../frontend/src/utils/mapOrderUi.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { issueGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');
const { issueGroupOrder } = await import('../../src/repositories/movement/unitOrderRepository.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { findHexPath } = await import('../../../shared/movement/index.js');
const { createHexGrid } = await import('../../../shared/map/index.js');

// Formacija sa tri rastrkane jedinice na povezanoj teritoriji.
async function setupFormation() {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const army = await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const armyId = Number(army.id);
  const add = async (parentGroupId, type) => {
    const before = new Set((await all('SELECT id FROM simulation_army_groups WHERE army_id = ?;', [armyId])).map((row) => row.id));
    await createSimulationArmyGroupRecord(simulationId, armyId, {
      parentGroupId, type, name: '', nameIsAuto: true, ...(type === 'unit' ? { unitType: 'infantry', personnel: 100 } : {})
    });
    return Number((await all('SELECT id FROM simulation_army_groups WHERE army_id = ?;', [armyId])).find((row) => !before.has(row.id)).id);
  };
  const holdingId = await add(null, 'holding');
  const unitIds = [await add(holdingId, 'unit'), await add(holdingId, 'unit'), await add(holdingId, 'unit')];
  const record = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const holders = new Map(record.map.landCells.map((cell, local) => [cell, record.map.holders[local]]));
  const start = record.units.find((unit) => unit.id === unitIds[0]).cell;
  const own = [...holders.keys()].filter((cell) => findHexPath(grid, start, cell, (entry) => holders.get(entry) === stateId));
  const cells = [own[0], own[Math.floor(own.length / 2)], own[own.length - 1]];
  for (const [index, id] of unitIds.entries()) await run('UPDATE simulation_army_groups SET map_cell = ? WHERE id = ?;', [cells[index], id]);
  return { simulationId, armyId, holdingId, unitIds, target: own[Math.floor(own.length / 4)] };
}

const ordersOf = (units, ids) => ids.map((id) => units.find((unit) => unit.id === id).order);

test('igracevo naredjenje formaciji salje sve jedinice na istu celiju, general cuva raspored', async () => {
  const { simulationId, armyId, holdingId, unitIds, target } = await setupFormation();
  const payload = { type: 'move', targetCell: target };
  const result = await issueGroupOrderRecord(simulationId, armyId, holdingId, payload);
  ordersOf(result.units, unitIds).forEach((order) => {
    assert.equal(order.unitTarget, target);
    assert.equal(order.path.at(-1), target);
    assert.equal(order.formationId, holdingId);
  });
  assert.deepEqual(result.skipped, { reserve: 0, forced: 0, air: 0, noPath: 0, reserveCities: [] });

  await issueGroupOrder(simulationId, armyId, holdingId, payload, { issuedBy: 'general' });
  const { units } = await getSimulationMapRecord(simulationId);
  assert.ok(new Set(ordersOf(units, unitIds).map((order) => order.unitTarget)).size > 1);
});

test('prinudno povlacenje i rezervni sastav ne zaustavljaju ostatak formacije', async () => {
  const { simulationId, armyId, holdingId, unitIds, target } = await setupFormation();
  const forced = { type: 'retreat', forced: true, unitTarget: target, target: { cell: target }, path: null, formationId: null };
  await run('UPDATE simulation_army_groups SET map_order = ? WHERE id = ?;', [JSON.stringify(forced), unitIds[0]]);
  await run("UPDATE simulation_army_groups SET formation_status = 'reserve' WHERE id = ?;", [unitIds[1]]);
  const result = await issueGroupOrderRecord(simulationId, armyId, holdingId, { type: 'move', targetCell: target });
  const orders = ordersOf(result.units, unitIds);
  assert.equal(orders[0].forced, true);
  assert.equal(orders[1].type, 'garrison');
  assert.equal(orders[1].reserveMove, true);
  assert.equal(orders[2].unitTarget, target);
  assert.equal(result.skipped.forced, 1);
  assert.equal(result.skipped.reserveCities[0].count, 1);
  await assert.rejects(() => issueGroupOrderRecord(simulationId, armyId, unitIds[0], { type: 'hold' }), /prinudnom povlačenju/);
});

test('jedinica bez puta ostaje, ostale krecu; bez ijedne se naredjenje odbija', async () => {
  const { simulationId, armyId, holdingId, unitIds, target } = await setupFormation();
  const { map } = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(map.cols, map.rows);
  const jugId = await stateIdByName(simulationId, 'Jug');
  const jugCells = map.landCells.filter((cell, local) => map.holders[local] === jugId);
  const stateId = await stateIdByName(simulationId, 'Sever');
  const holders = new Map(map.landCells.map((cell, local) => [cell, map.holders[local]]));
  const cut = jugCells.find((cell) => !findHexPath(grid, cell, target, (entry) => holders.get(entry) === stateId));
  assert.ok(cut !== undefined);
  await run('UPDATE simulation_army_groups SET map_cell = ? WHERE id = ?;', [cut, unitIds[0]]);
  const payload = { type: 'move', targetCell: target };
  const result = await issueGroupOrderRecord(simulationId, armyId, holdingId, payload);
  assert.equal(result.skipped.noPath, 1);
  assert.equal(ordersOf(result.units, unitIds)[2].unitTarget, target);
  await assert.rejects(() => issueGroupOrderRecord(simulationId, armyId, unitIds[0], payload), /Nema puta/);
});

test('cilj na oznaci formacije je celija ispod misa, a greska jedne grupe ne prekida ostale', async () => {
  const marker = { kind: 'unit', unitId: 5, unit: { cell: null }, groundCell: 42 };
  assert.equal(cellOf(marker), 42);
  assert.deepEqual(buildAttackUnitPayload(marker), { type: 'attack', targetCell: 42 });
  assert.deepEqual(buildAttackUnitPayload({ ...marker, unit: { cell: 7 } }), { type: 'attack', targetGroupId: 5 });

  const result = await runForGroups([{ id: 1, name: 'A' }, { id: 2, name: 'B' }], async (node) => {
    if (node.id === 1) throw new Error('Nema puta.');
    return { units: ['b'], skipped: { reserve: 2, air: 1 } };
  });
  assert.deepEqual(result.units, ['b']);
  assert.equal(result.error, 'A: Nema puta.');
  assert.match(result.notice, /2 u rezervnom sastavu .*, 1 avijacija/);
  assert.equal(describeSkippedUnits([undefined]), '');
});
