import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { isReserveNode, resolveOrderRoots, runForGroups } from '../../../frontend/src/utils/mapOrderUi.js';

const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { issueGroupOrderRecord } = await import('../../src/services/movement/movementActionService.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { planReserveFollow } = await import('../../src/models/reserveFollowModel.js');
const { runMovementTurn } = await import('../../src/models/movementTurnModel.js');
const { createReserveAccess, findHexPath, hexDistance } = await import('../../../shared/movement/index.js');
const { createHexGrid } = await import('../../../shared/map/index.js');

// Divizija (bez oznake) sa dvije brigade; svaka ima jednu jedinicu. reserve = oznacene brigade.
async function setupDivision(reserve) {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  const armyId = Number((await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId })).id);
  const ids = async () => (await all('SELECT id FROM simulation_army_groups WHERE army_id = ?;', [armyId])).map((row) => Number(row.id));
  const add = async (parentGroupId, type) => {
    const before = new Set(await ids());
    await createSimulationArmyGroupRecord(simulationId, armyId, {
      parentGroupId, type, name: '', nameIsAuto: true, ...(type === 'unit' ? { unitType: 'infantry', personnel: 100 } : {})
    });
    return (await ids()).find((id) => !before.has(id));
  };
  const division = await add(null, 'holding');
  const brigades = [await add(division, 'holding'), await add(division, 'holding')];
  const units = [await add(brigades[0], 'unit'), await add(brigades[1], 'unit')];
  for (const index of reserve) await run("UPDATE simulation_army_groups SET formation_status = 'reserve' WHERE id = ?;", [brigades[index]]);
  const record = await getSimulationMapRecord(simulationId);
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const holders = new Map(record.map.landCells.map((cell, local) => [cell, record.map.holders[local]]));
  const start = record.units.find((unit) => unit.id === units[0]).cell;
  const cities = record.cities.filter((city) => city.stateId === stateId);
  const cityCells = new Set(cities.map((city) => city.cell));
  const other = cities.find((city) => city.cell !== start);
  const reachable = (cell) => findHexPath(grid, start, cell, (entry) => holders.get(entry) === stateId);
  const nearest = (cell) => [...cities].sort((a, b) => hexDistance(grid, cell, a.cell) - hexDistance(grid, cell, b.cell))[0];
  const target = [...holders.keys()].find((cell) => holders.get(cell) === stateId && !cityCells.has(cell) && reachable(cell) && nearest(cell).id === other.id);
  return { simulationId, armyId, division, brigades, units, other, target };
}

const orderOf = (result, id) => result.units.find((unit) => unit.id === id).order;

test('mjesovita formacija: aktivna ide na cilj, rezervni sastav u svoj grad najblizi cilju', async () => {
  const s = await setupDivision([1]);
  const result = await issueGroupOrderRecord(s.simulationId, s.armyId, s.division, { type: 'move', targetCell: s.target });
  assert.equal(orderOf(result, s.units[0]).unitTarget, s.target);
  const reserve = orderOf(result, s.units[1]);
  assert.equal(reserve.type, 'garrison');
  assert.equal(reserve.unitTarget, s.other.cell);
  assert.equal(reserve.reserveMove, true);
  assert.equal(reserve.issuedBy, 'player');
  assert.deepEqual(result.skipped.reserveCities, [{ city: s.other.name, count: 1 }]);

  const hold = await issueGroupOrderRecord(s.simulationId, s.armyId, s.division, { type: 'hold' });
  assert.equal(hold.skipped.reserve, 1);
  assert.equal(orderOf(hold, s.units[1]).unitTarget, s.other.cell, 'Drzi poziciju ne dira rezervni sastav');
});

test('formacija cije su sve brigade u rezervnom sastavu prima Kreni i stize u grad', async () => {
  const s = await setupDivision([0, 1]);
  const result = await issueGroupOrderRecord(s.simulationId, s.armyId, s.division, { type: 'move', targetCell: s.target });
  s.units.forEach((id) => assert.equal(orderOf(result, id).unitTarget, s.other.cell));
  await assert.rejects(() => issueGroupOrderRecord(s.simulationId, s.armyId, s.division, { type: 'patrol', patrolCells: [s.target, s.other.cell] }), /rezervnom sastavu/);
  const turns = Math.ceil(orderOf(result, s.units[0]).path.length / 3) + 1;
  for (let turn = 0; turn < turns; turn += 1) await executeSimulationNextTurn(s.simulationId);
  const [row] = await all('SELECT map_cell FROM simulation_army_groups WHERE id = ?;', [s.units[0]]);
  assert.equal(Number(row.map_cell), s.other.cell);
});

test('Garnizon salje oba sastava u isti svoj grad', async () => {
  const s = await setupDivision([1]);
  const result = await issueGroupOrderRecord(s.simulationId, s.armyId, s.division, { type: 'garrison', targetCityId: s.other.id });
  s.units.forEach((id) => assert.equal(orderOf(result, id).unitTarget, s.other.cell));
});

test('grad bez puta se preskace, a avijacija rezervnog sastava ostaje u bazi', () => {
  const grid = createHexGrid(10, 1);
  // Celija 5 je tudja, pa je grad na 7 odsjecen od jedinice na 1.
  const holderByCell = new Map(Array.from({ length: 10 }, (_, cell) => [cell, cell === 5 ? 2 : 1]));
  const plan = planReserveFollow({
    context: { grid, holderByCell }, relations: { ownStates: { 1: [1] }, enemies: { 1: [2] } }, stateId: 1, cell: 8,
    cities: [{ id: 1, name: 'A', map_cell: 3 }, { id: 2, name: 'B', map_cell: 7 }, { id: 3, name: 'C', map_cell: 5 }],
    rows: [{ id: 1, unit_type: 'infantry', map_cell: 1 }, { id: 2, unit_type: 'aviation', map_cell: 1 }]
  });
  assert.equal(plan.moves[0].city.name, 'A');
  assert.equal(plan.air, 1);
  assert.equal(plan.noPath, 0);
});

test('mapa: neoznacena divizija sa svim brigadama u sastavu je rezervni sastav', async () => {
  const nodes = [
    { id: 1, parentId: null, type: 'holding', zone: 'active' },
    { id: 2, parentId: 1, type: 'holding', zone: 'formation' },
    { id: 3, parentId: 2, type: 'unit', zone: 'formation' },
    { id: 4, parentId: null, type: 'unit', zone: 'active' }
  ];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  assert.equal(isReserveNode(nodes, nodes[0]), true);
  const roots = (type) => resolveOrderRoots({ nodes, nodeById, selectedIds: new Set([1, 3, 4]), commandable: [nodes[0], nodes[2], nodes[3]], type }).map((node) => node.id);
  assert.deepEqual(roots('move'), [1, 4]);
  assert.deepEqual(roots('attack'), [4]);
  const result = await runForGroups([nodes[0]], async () => ({ units: [], skipped: { reserveCities: [{ city: 'Nis', count: 2 }] } }));
  assert.match(result.notice, /Nis \(2\)/);
});

test('rezervni sastav se vraca preko teritorije sa pravom prolaza, ali ne preko neprijateljske', () => {
  const grid = createHexGrid(10, 1);
  const holderByCell = new Map(Array.from({ length: 10 }, (_, cell) => [cell, cell < 5 ? 2 : 1]));
  const relations = { ownStates: { 1: [1], 2: [2] }, enemies: {}, allies: {}, passage: { 1: [2] } };
  const order = { type: 'garrison', target: { cell: 7 }, unitTarget: 7, path: null, formationId: null, reserveMove: true, friendlyOnly: true };
  const unit = { id: 1, stateId: 1, unitType: 'infantry', cell: 2, progress: 0, speedFactor: 0.5, order, engaged: false, isAir: false, canCapture: false, canFight: false, canJoinBattle: false };
  runMovementTurn([unit], { grid, holderByCell, relations, captureStateOf: (id) => id, cityCells: new Set(), cityCellsByState: new Map(), anchorCellByState: new Map() });
  assert.equal(unit.cell, 5);
  assert.equal(unit.order.type, 'garrison');
  const atWar = createReserveAccess(holderByCell, { ...relations, enemies: { 1: [2] } }, 1);
  assert.equal(atWar(2), false);
  assert.equal(atWar(7), true);
});
