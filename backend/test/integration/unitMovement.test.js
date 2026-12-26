import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { issueGroupOrderRecord, setArmyBaseCity } = await import('../../src/services/movement/movementActionService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { findHexPath } = await import('../../../shared/movement/index.js');
const { createHexGrid } = await import('../../../shared/map/index.js');

async function setupUnit(simulationId, stateId, unitType = 'motorized') {
  const army = await createSimulationArmyRecord(simulationId, { name: `Vojska ${stateId}`, stateId });
  const structure = await createSimulationArmyGroupRecord(simulationId, Number(army.id), {
    parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType, personnel: 100
  });
  const unit = structure.groups.find((group) => !group.isDefault);
  return { armyId: Number(army.id), groupId: Number(unit.id) };
}

async function mapContext(simulationId) {
  const record = await getSimulationMapRecord(simulationId);
  const holderByCell = new Map(record.map.landCells.map((cell, local) => [cell, record.map.holders[local]]));
  return { record, grid: createHexGrid(record.map.cols, record.map.rows), holderByCell };
}

// Najdalja celija drzave do koje vodi put po njenoj teritoriji.
function farOwnCell(context, stateId, fromCell) {
  const own = (cell) => context.holderByCell.get(cell) === stateId;
  let best = { cell: fromCell, length: 0 };
  for (const [cell, holder] of context.holderByCell) {
    if (holder !== stateId) continue;
    const path = findHexPath(context.grid, fromCell, cell, own);
    if (path && path.length > best.length) best = { cell, length: path.length };
  }
  return best;
}

test('jedinica nastaje u baznom gradu, krece se brzinom tipa i u miru ne smije na tudju teritoriju', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const { armyId, groupId } = await setupUnit(simulationId, severId);
  let context = await mapContext(simulationId);
  const unit = context.record.units.find((entry) => entry.id === groupId);
  const capital = context.record.cities.find((city) => city.stateId === severId && city.isCapital);
  assert.equal(unit.cell, capital.cell);
  assert.equal(unit.speed, 12);

  const target = farOwnCell(context, severId, unit.cell);
  assert.ok(target.length > 13, 'mapa mora imati put duži od jednog poteza');
  const ordered = await issueGroupOrderRecord(simulationId, armyId, groupId, { type: 'move', targetCell: target.cell });
  const orderedUnit = ordered.units.find((entry) => entry.id === groupId);
  assert.equal(orderedUnit.order.path.length, target.length);

  const jugCell = [...context.holderByCell].find(([, holder]) => holder === jugId)[0];
  await assert.rejects(() => issueGroupOrderRecord(simulationId, armyId, groupId, { type: 'move', targetCell: jugCell }), /ne smije/);

  await executeSimulationNextTurn(simulationId);
  context = await mapContext(simulationId);
  const moved = context.record.units.find((entry) => entry.id === groupId);
  assert.equal(moved.cell, orderedUnit.order.path[12]);
  assert.equal(moved.order.type, 'move');

  const otherCity = context.record.cities.find((city) => city.stateId === severId && !city.isCapital);
  await setArmyBaseCity(simulationId, armyId, { cityId: otherCity.id });
  await assert.rejects(() => setArmyBaseCity(simulationId, armyId, { cityId: context.record.cities.find((city) => city.stateId === jugId).id }), /države kojoj/);
});

test('u ratu jedinica ulazi na neprijateljsku teritoriju i zauzima celije oko sebe (zona kontrole)', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const { armyId, groupId } = await setupUnit(simulationId, severId, 'motorized');
  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'Sever', sideBName: 'Jug', sideAParticipantIds: [severId], sideBParticipantIds: [jugId]
  });
  let context = await mapContext(simulationId);
  const jugCities = new Set(context.record.cities.filter((city) => city.stateId === jugId).map((city) => city.cell));
  const target = [...context.holderByCell].find(([cell, holder]) => holder === jugId && !jugCities.has(cell))[0];
  await issueGroupOrderRecord(simulationId, armyId, groupId, { type: 'move', targetCell: target });
  const [before] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [jugId]);

  for (let turn = 0; turn < 6; turn += 1) await executeSimulationNextTurn(simulationId);
  context = await mapContext(simulationId);
  const unit = context.record.units.find((entry) => entry.id === groupId);
  assert.equal(unit.cell, target);
  assert.equal(context.holderByCell.get(target), severId);
  const officialLocal = context.record.map.landCells.indexOf(target);
  assert.equal(context.record.map.officials[officialLocal], jugId, 'zauzeto je okupirano, ne zvanično');
  const [after] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [jugId]);
  assert.ok(Number(after.territories) < Number(before.territories));
  await run('SELECT 1;');
});
