import assert from 'node:assert/strict';
import test from 'node:test';
import { cellCenterX, cellCenterY, createHexGrid } from '../../../shared/map/index.js';
import { planAreaDeployment } from '../../../shared/military/areaDeploymentPlanner.js';
import { isInsideArea, normalizeAreaPoints, thinAreaPoints } from '../../../shared/military/formationArea.js';
import { matchMinCost } from '../../../shared/military/minCostMatching.js';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';

// Prostor formacije i raspored jedinica po njemu (REQ-SW-1377, Issue #963).
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const { runArmyGroupBatchRecord } = await import('../../src/services/simulationArmyGroupBatchService.js');

const COLS = 40;
const grid = createHexGrid(COLS, 24);
const cellAt = (column, row) => row * COLS + column;
const cells = Array.from({ length: 30 * 16 }, (_, index) => cellAt(5 + (index % 30), 4 + Math.floor(index / 30)));
const unit = (id, cell, needsCity = false) => ({ id, cell, needsCity });
const far = cellAt(0, 0);
const division = { id: 1, children: [
  { id: 10, children: [unit(101, far), unit(102, far), unit(103, far), unit(104, far)] },
  { id: 20, children: [unit(201, far), unit(202, far)] }
] };
const pointOf = (cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)];

function isConnected(zone) {
  const left = new Set(zone);
  const queue = [zone[0]];
  left.delete(zone[0]);
  const near = (a, b) => Math.hypot(pointOf(a)[0] - pointOf(b)[0], pointOf(a)[1] - pointOf(b)[1]) < 2;
  while (queue.length) {
    const at = queue.pop();
    [...left].filter((cell) => near(at, cell)).forEach((cell) => { left.delete(cell); queue.push(cell); });
  }
  return left.size === 0;
}

test('divizija dijeli prostor na povezane cjeline brigada srazmjerno broju jedinica', () => {
  const { sectors, posts } = planAreaDeployment({ grid, cells, root: division, cities: [] });
  const [first, second] = [sectors.get(10), sectors.get(20)];
  assert.equal(first.length + second.length, cells.length);
  assert.ok(!first.some((cell) => second.includes(cell)));
  assert.ok(isConnected(first) && isConnected(second));
  assert.ok(first.length > second.length * 1.3, `${first.length} : ${second.length}`);
  assert.equal(new Set(posts.map((post) => post.cell)).size, 6, 'svaka jedinica ima svoje mjesto');
  for (const post of posts) assert.ok(sectors.get(post.unitId < 200 ? 10 : 20).includes(post.cell), 'jedinica je u dijelu svoje brigade');
});

test('ponovljen raspored na mjestu ne pokreće nikoga', () => {
  const { posts } = planAreaDeployment({ grid, cells, root: division, cities: [] });
  const placed = new Map(posts.map((post) => [post.unitId, post.cell]));
  const settle = (node) => (node.children ? { ...node, children: node.children.map(settle) } : { ...node, cell: placed.get(node.id) });
  const again = planAreaDeployment({ grid, cells, root: settle(division), cities: [] });
  assert.ok(again.posts.every((post) => post.isStaying));
});

test('jedinica bira grad u svom dijelu, a rezervni sastav bez grada ostaje', () => {
  const root = { id: 1, children: [unit(11, far, true), unit(12, far)] };
  const cities = [{ id: 7, cell: cellAt(10, 8) }];
  const { posts, stranded } = planAreaDeployment({ grid, cells, root, cities });
  assert.equal(posts.find((post) => post.unitId === 11).cityId, 7);
  assert.deepEqual(stranded, []);
  assert.deepEqual(planAreaDeployment({ grid, cells, root, cities: [] }).stranded, [11]);
});

test('od dva grada u istom dijelu veći ima prednost', () => {
  const root = { id: 1, children: [unit(11, far)] };
  const cities = [{ id: 1, cell: cellAt(21, 12), population: 5000 }, { id: 2, cell: cellAt(22, 12), population: 500000 }, { id: 3, cell: cellAt(5, 4), population: 400000 }];
  assert.equal(planAreaDeployment({ grid, cells, root, cities }).posts[0].cityId, 2);
});

test('jedinica iz velikog grada ostaje u njemu, a dalja ide na drugo mjesto', () => {
  const [big, small] = [cellAt(18, 12), cellAt(28, 12)];
  const root = { id: 1, children: [unit(11, cellAt(6, 5)), unit(12, big)] };
  const cities = [{ id: 1, cell: big, population: 900000 }, { id: 2, cell: small, population: 1000 }];
  const { posts } = planAreaDeployment({ grid, cells, root, cities });
  assert.deepEqual(posts.find((post) => post.unitId === 12), { unitId: 12, cell: big, cityId: 1, isStaying: true });
  assert.equal(posts.find((post) => post.unitId === 11).cell, small);
});

test('brigada sa svojim prostorom ga zadržava, ostale dijele ostatak', () => {
  const own = cells.filter((cell) => cell % COLS < 12);
  const root = { id: 1, children: [{ ...division.children[0], own }, division.children[1]] };
  const { sectors } = planAreaDeployment({ grid, cells, root, cities: [] });
  assert.deepEqual(sectors.get(10), own);
  assert.equal(sectors.get(20).length, cells.length - own.length);
});

test('manje ćelija nego jedinica i prazan prostor ne ruše raspored', () => {
  assert.equal(planAreaDeployment({ grid, cells: cells.slice(0, 2), root: division, cities: [] }).posts.length, 6);
  assert.deepEqual(planAreaDeployment({ grid, cells: [], root: division, cities: [] }).posts, []);
});

test('uparivanje je najjeftinije, a ne prvo po redu', () => {
  assert.deepEqual(matchMinCost([[1, 2], [1, 10]]), [1, 0]);
  assert.deepEqual(matchMinCost([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2]);
});

test('linija prostora se provjerava i prorjeđuje', () => {
  const circle = Array.from({ length: 500 }, (_, index) => [Math.cos(index / 79.6) * 50 + 100, Math.sin(index / 79.6) * 50 + 100]);
  const thin = thinAreaPoints(circle);
  assert.equal(thin.length, 60);
  assert.ok(isInsideArea([100, 100], thin) && !isInsideArea([160, 100], thin));
  for (const bad of [null, [[1, 2]], [[1, 2], [3, 4], ['5', 6]], [[1, 2], [3, 4], [5, Infinity]]]) assert.equal(normalizeAreaPoints(bad), null);
});

test('prostor se pamti uz formaciju, a prostor divizije poništava ranije prostore brigada', async () => {
  const simulationId = await createEconomySimulation();
  const stateId = await stateIdByName(simulationId, 'Sever');
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [{ id: armyId }] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  const add = async (parentGroupId, type) => {
    await createSimulationArmyGroupRecord(simulationId, armyId, { parentGroupId, type, name: '', nameIsAuto: true, ...(type === 'unit' ? { unitType: 'infantry', personnel: 100 } : {}) });
    return Number((await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ?;', [armyId]))[0].id);
  };
  const top = await add(null, 'holding');
  const brigade = await add(top, 'holding');
  const battalion = await add(brigade, 'unit');
  const batch = (groupId, area) => runArmyGroupBatchRecord(simulationId, armyId, { action: 'area', groupIds: [groupId], area });
  const areaOf = (army, id) => army.groups.find((group) => group.id === id).mapArea;
  const area = [[0, 0], [10.04, 0], [10, 10]];
  assert.deepEqual(areaOf(await batch(brigade, area), brigade), [[0, 0], [10, 0], [10, 10]]);
  const army = await batch(top, area);
  assert.ok(areaOf(army, top));
  assert.equal(areaOf(army, brigade), null);
  assert.equal(areaOf(await batch(top, null), top), null);
  await assert.rejects(() => batch(battalion, area), /zadaje formaciji/);
  await assert.rejects(() => batch(top, [[0, 0]]), /od 3 do 60/);
});

test('ekran od linije na karti pravi naređenja: u svoj grad garnizon, a jedinica u bici i tuđa zemlja ne ulaze', async () => {
  const { planFormationArea, describeSavedArea } = await import('../../../frontend/src/utils/armyAreaUi.js');
  const { createPositions } = await import('../../../frontend/src/utils/armyFormationPositionsUi.js');
  const { describeGroupBatch } = await import('../../../frontend/src/utils/armyGroupBatchUi.js');
  const map = { cols: COLS, rows: 24, landCells: cells, holders: cells.map((cell) => (cell % COLS < 20 ? 1 : 2)) };
  const positions = createPositions(map);
  const at = cellAt(8, 6);
  const row = (id, kind, parentId, group = {}) => ({ id, kind, parentId, name: `F${id}`, city: 'Polazni', group: { unitType: 'infantry', zone: 'active', ...group } });
  const rows = [row(1, 'formation', null), row(11, 'unit', 1), row(12, 'unit', 1, { zone: 'formation' }), row(13, 'unit', 1, { engagedBattleId: 5 })];
  const nodes = [11, 12, 13].map((id) => ({ id, cell: at, armyId: 3 }));
  const cities = [{ id: 7, name: 'Moj', stateId: 1, cell: cellAt(13, 15), population: 1000 }, { id: 8, name: 'Tudji', stateId: 2, cell: cellAt(22, 15), population: 9000 }];
  const [left, top] = pointOf(cellAt(11, 12));
  const [right, bottom] = pointOf(cellAt(28, 19));
  const points = [[left, top], [right, top], [right, bottom], [left, bottom]];
  const input = { record: { map, battles: [], cities }, rows, layout: [{ id: 1, color: '#fff' }], mapUnits: { nodes }, positions, stateIds: new Set([1]), formationId: 1 };
  const plan = planFormationArea({ ...input, points });
  assert.deepEqual(plan.engaged, ['F13']);
  assert.deepEqual(plan.moves.find((move) => move.memberId === 12).order, { type: 'garrison', targetCityId: 7 });
  const { order } = plan.moves.find((move) => move.memberId === 11);
  assert.ok(order.type === 'garrison' || order.targetCell % COLS < 20, 'cilj je na svojoj teritoriji');
  assert.ok(plan.zones[0].path.length > 0);
  assert.deepEqual(describeSavedArea({ units: [{ id: 11 }, { id: 12 }], nodeById: new Map([[11, { cell: at, order: { path: [at, cellAt(14, 15)] } }], [12, { cell: cellAt(14, 15) }]]), points, positions }), { total: 2, inside: 1, coming: 1, isPending: true });
  assert.equal(planFormationArea({ ...input, points: points.map(([x, y]) => [x + 200, y]) }).hasTerritory, false);
  assert.match(describeGroupBatch({ action: 'area', groupIds: [1], area: points })(null, { groups: [{ id: 1, name: '1. brigada' }] }), /prostor je zadat/);
});
