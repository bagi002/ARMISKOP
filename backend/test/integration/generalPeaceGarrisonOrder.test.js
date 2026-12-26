import test from 'node:test';
import assert from 'node:assert/strict';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import {
  all, createArmyWithUnit, createSimulation, createState, removeTemporaryDatabase, run, strongTank
} from '../helpers/warBattleTestHarness.js';

const { insertCity } = await import('../../src/repositories/simulationCityRepository.js');
const { insertSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { loadGeneralWorld } = await import('../../src/repositories/general/generalWorldRepository.js');
const { executeMoveFight } = await import('../../src/services/general/generalUnitExecutors.js');
const { createGeneralReport } = await import('../../src/services/general/generalReport.js');

test.after(removeTemporaryDatabase);

test('general ucitava odnos i upisuje garnizon svakoj jedinici brigade pojedinacno (Issue #232)', async () => {
  const simulationId = await createSimulation('Mirodopski garnizon');
  const stateId = await createState(simulationId, 'Domaca drzava', 300);
  const neighbor = await createState(simulationId, 'Susjedna drzava', 100);
  await insertSimulationMap({
    simulationId, seed: 'garrison-order', generatorVersion: 'hex-v1', cellKm2: 100, cols: 4, rows: 1,
    landCells: [0, 1, 2, 3], holders: [stateId, stateId, stateId, neighbor], officials: [stateId, stateId, stateId, neighbor],
    anchors: {}
  });
  const cityId = await insertCity(simulationId, stateId, {
    name: 'Garnizonski grad', cell: 2, isCapital: true, population: 1000, infrastructure: 50
  });
  await setRelationValue(simulationId, stateId, neighbor, -65, 0);
  const { armyId, groupId } = await createArmyWithUnit(simulationId, stateId, 'Vojska', 'Prva jedinica', [strongTank]);
  const holding = await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, group_type, name) VALUES (?, ?, 'holding', 'Brigada');",
    [simulationId, armyId]
  );
  await run('UPDATE simulation_army_groups SET parent_group_id = ?, map_cell = 0 WHERE id = ?;', [holding.lastID, groupId]);
  await run(
    "INSERT INTO simulation_army_groups (simulation_id, army_id, parent_group_id, group_type, name, map_cell) VALUES (?, ?, ?, 'unit', 'Druga jedinica', 1);",
    [simulationId, armyId, holding.lastID]
  );

  const world = await loadGeneralWorld(simulationId, armyId);
  assert.equal(world.relationOf(stateId, neighbor), -65);
  const options = { peaceBorderWatch: true, reserveSharePercent: 0 };
  const plan = planMoveFight(world, options);
  // Jedan grad na teritoriji: oba bataljona idu u njega, ali svaki svojim nalogom (brigada nije blok u miru).
  assert.deepEqual(plan.actions.map(({ payload }) => payload), [{ type: 'garrison', targetCityId: cityId }, { type: 'garrison', targetCityId: cityId }]);
  assert.ok(plan.actions.every(({ groupId, unitIds }) => unitIds.length === 1 && unitIds[0] === groupId));
  assert.ok(plan.notes.some((note) => note.includes('Susjedna drzava (odnos -65)')));
  const report = createGeneralReport(0);
  await executeMoveFight({ simulationId, armyId, context: { world }, plan, report });
  assert.deepEqual(report.skipped, []);
  const rows = await all('SELECT map_order FROM simulation_army_groups WHERE parent_group_id = ?;', [holding.lastID]);
  assert.equal(rows.length, 2);
  for (const { map_order: orderJson } of rows) {
    const order = JSON.parse(orderJson);
    assert.equal(order.type, 'garrison');
    assert.equal(order.target.cityId, cityId);
    assert.equal(order.unitTarget, 2);
  }
  const repeated = planMoveFight(await loadGeneralWorld(simulationId, armyId), options);
  assert.deepEqual(repeated.actions, []);
  assert.ok(repeated.notes.some((note) => note.includes('zadržano 2, novih naloga 0')));
});
