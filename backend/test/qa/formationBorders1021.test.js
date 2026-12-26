import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { cellCenterX, cellCenterY, createHexGrid, neighborIndex } from '../../../shared/map/index.js';
import { planBorderPosts } from '../../../shared/military/borderDeployment.js';
import { createBorderDrag, findBorderAt, listBorderEdges } from '../../../shared/military/borderShift.js';
import { isInsideArea, listAreaCells, normalizeAreaCells, parseArea, toCellArea } from '../../../shared/military/formationArea.js';

// Pomjeranje granice između formacija i prijedlog rasporeda (REQ-SW-1434, Issue #1021).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { planAreaReturn, planBorders } = load('utils/armyBorderPlanUi.js');
const { buildBorderBase, listAreaChanges, resolveHeldShare, resolveMinCells } = load('utils/armyBorderUi.js');
const { createPositions } = load('utils/armyFormationPositionsUi.js');

const COLS = 40;
const grid = createHexGrid(COLS, 24);
const cellAt = (column, row) => row * COLS + column;
const columnOf = (cell) => cell % COLS;
const at = (cell) => ({ x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) });
const cells = Array.from({ length: 30 * 16 }, (_, index) => cellAt(5 + (index % 30), 4 + Math.floor(index / 30)));
// Tri brigade od zapada ka istoku: 1 do kolone 14, 2 do 24, 3 dalje.
const ownerOf = (cell) => (columnOf(cell) < 15 ? 1 : columnOf(cell) < 25 ? 2 : 3);
const owners = new Map(cells.map((cell) => [cell, ownerOf(cell)]));
const cellsOf = (map, id) => [...map].filter(([, owner]) => owner === id).map(([cell]) => cell);
const grab = (pair, row = 12) => findBorderAt(listBorderEdges(grid, owners), at(cellAt(pair === '1-2' ? 15 : 25, row)), 2);
// Pomak u kolonama mreže.
const shift = (edge, columns) => ({ x: edge.point.x + columns * Math.sqrt(3), y: edge.point.y });
const dragBy = (edge, columns, options = {}) => createBorderDrag({ grid, ownerByCell: owners, pair: edge.pair, from: edge.point, ...options })(shift(edge, columns));

test('granica se pomjera za mišem: što jedna dobije druga gubi, a treća se ne mijenja', () => {
  const edge = grab('1-2');
  assert.deepEqual([...edge.pair].sort(), [1, 2]);
  const { ownerByCell, limitedId } = dragBy(edge, 5);
  assert.equal(limitedId, null);
  assert.equal(ownerByCell.size, owners.size, 'nema ničije teritorije');
  assert.deepEqual(cellsOf(ownerByCell, 3), cellsOf(owners, 3));
  const gained = cellsOf(ownerByCell, 1).length - cellsOf(owners, 1).length;
  assert.ok(gained > 15, `dobijeno ${gained}`);
  assert.equal(cellsOf(owners, 2).length - cellsOf(ownerByCell, 2).length, gained);
  assert.equal(ownerByCell.get(cellAt(18, 12)), 1, 'granica je došla do miša');
  assert.equal(owners.get(cellAt(18, 12)), 2, 'polazna podjela se ne mijenja');
  assert.deepEqual([...dragBy(edge, 0).ownerByCell], [...owners], 'vraćen miš vraća granicu');
});

test('formacija ne ostaje bez prostora, a granica kaže zbog koga je stala', () => {
  const { ownerByCell, limitedId } = dragBy(grab('1-2'), 60, { minCells: new Map([[1, 4], [2, 40]]) });
  assert.equal(limitedId, 2);
  assert.ok(cellsOf(ownerByCell, 2).length >= 40);
  const back = dragBy(grab('1-2'), -60, { minCells: new Map([[1, 4], [2, 40]]) });
  assert.equal(back.limitedId, 1);
  assert.ok(cellsOf(back.ownerByCell, 1).length >= 4);
});

test('ostrvo ostaje svojoj formaciji, a odsječen komad prelazi susjedu', () => {
  const island = [cellAt(7, 22), cellAt(8, 22)];
  const withIsland = new Map([...owners, ...island.map((cell) => [cell, 1])]);
  const edge = grab('1-2');
  const { ownerByCell } = createBorderDrag({ grid, ownerByCell: withIsland, pair: edge.pair, from: edge.point })(shift(edge, -6));
  assert.ok(island.every((cell) => ownerByCell.get(cell) === 1));
  const main = new Set(cellsOf(ownerByCell, 1).filter((cell) => !island.includes(cell)));
  const seen = [[...main][0]];
  main.delete(seen[0]);
  for (let index = 0; index < seen.length; index += 1) {
    for (let direction = 0; direction < 6; direction += 1) { const next = neighborIndex(grid, seen[index], direction); if (main.delete(next)) seen.push(next); }
  }
  assert.equal(main.size, 0, 'glavni dio je jedna cjelina');
});

test('miš hvata samo granicu između dvije formacije, ne obalu ni unutrašnjost', () => {
  const edges = listBorderEdges(grid, owners);
  assert.ok(edges.every(({ pair: [left, right] }) => left !== right));
  assert.equal(findBorderAt(edges, at(cellAt(10, 12)), 0.4), null);
  assert.equal(findBorderAt(edges, at(cellAt(5, 12)), 0.4), null);
});

const unit = (id, cell, extra = {}) => ({ id, cell, needsCity: false, isAir: false, isAtBase: false, ...extra });
const city = (id, column, row, population = 1000) => ({ id, name: `G${id}`, stateId: 1, cell: cellAt(column, row), population });
const plan = (formations, cities, extra = {}) => planBorderPosts({ grid, cities, regionOf: () => 1, isPeace: true, ...extra,
  formations: formations.map((entry) => ({ weight: 300, gained: [], fixedCells: [], ...entry })) });

test('ko je u svom novom prostoru ostaje, ostali idu u najbliži slobodan grad', () => {
  const { ownerByCell } = dragBy(grab('1-2'), 5);
  const cities = [city(1, 9, 12), city(2, 17, 12), city(3, 21, 8), city(4, 21, 16)];
  const { posts, stranded } = plan([
    { id: 1, cells: cellsOf(ownerByCell, 1), units: [unit(11, cellAt(9, 12))] },
    { id: 2, cells: cellsOf(ownerByCell, 2), units: [unit(21, cellAt(17, 12)), unit(22, cellAt(21, 8))] }
  ], cities);
  assert.deepEqual(posts.map((post) => [post.unitId, post.cityId, post.isStaying]), [[11, 1, true], [21, 4, false], [22, 3, true]]);
  assert.deepEqual(stranded, []);
});

test('u miru jedinica bez grada u svom prostoru dijeli grad ili ide u najbliži, u ratu drži teren', () => {
  const area = cellsOf(owners, 1);
  const units = [unit(11, cellAt(20, 12)), unit(12, cellAt(20, 13))];
  const shared = plan([{ id: 1, cells: area, units }], [city(1, 9, 12), city(2, 20, 12)]);
  assert.deepEqual(shared.posts.map((post) => [post.cityId, post.isOutside]), [[1, false], [1, false]]);
  const outside = plan([{ id: 1, cells: area, units: [unit(11, cellAt(20, 12))] }], [city(2, 17, 12)]);
  assert.deepEqual(outside.posts.map((post) => [post.cityId, post.isOutside]), [[2, true]]);
  const war = plan([{ id: 1, cells: area, units }], [], { isPeace: false });
  assert.ok(war.posts.every((post) => post.cityId === null && area.includes(post.cell)));
  assert.equal(new Set(war.posts.map((post) => post.cell)).size, 2);
  const cut = plan([{ id: 1, cells: area, units: [unit(11, cellAt(20, 12))] }], [], { isPeace: false, regionOf: (cell) => (area.includes(cell) ? 1 : 2) });
  assert.deepEqual([cut.posts, cut.stranded], [[], [11]], 'preko mora ne može');
});

test('dodatna jedinica kreće samo kada bi dobijeni dio i dalje držao susjed, a ponovljen prijedlog ne pokreće nikoga', () => {
  const { ownerByCell } = dragBy(grab('1-2'), 8);
  const cities = [city(1, 7, 12), city(2, 8, 6), city(3, 20, 12), city(4, 23, 12)];
  const formations = (cellOf = {}) => [
    { id: 1, cells: cellsOf(ownerByCell, 1), gained: cellsOf(ownerByCell, 1).filter((cell) => owners.get(cell) !== 1), units: [unit(11, cellOf[11] ?? cellAt(7, 12)), unit(12, cellOf[12] ?? cellAt(8, 6))] },
    { id: 2, cells: cellsOf(ownerByCell, 2), units: [unit(21, cellAt(23, 12))] }
  ];
  const first = plan(formations(), cities);
  assert.deepEqual(first.posts.filter((post) => !post.isStaying).map((post) => post.cityId), [3]);
  const settled = Object.fromEntries(first.posts.map((post) => [post.unitId, post.cell]));
  assert.ok(plan(formations(settled), cities).posts.every((post) => post.isStaying));
  assert.ok(plan(formations().map((entry) => ({ ...entry, gained: [] })), cities).posts.every((post) => post.isStaying));
});

test('prostor od ćelija se čuva kao rasponi i odbija neuredan zapis', () => {
  const area = toCellArea([7, 5, 6, 12]);
  assert.deepEqual(area, { cells: [[5, 7], [12, 12]] });
  assert.deepEqual(listAreaCells(area), [5, 6, 7, 12]);
  assert.deepEqual(parseArea(JSON.stringify(area)), area);
  for (const bad of [null, {}, { cells: [] }, { cells: [[3, 2]] }, { cells: [[1, 4], [4, 6]] }, { cells: [[1, 2], [3, 4]] }, { cells: [[-1, 2]] }, { cells: [[1, 2.5]] }]) assert.equal(normalizeAreaCells(bad), null);
  assert.ok(isInsideArea([1, 1], [[0, 0], [4, 0], [0, 4]]), 'ranije nacrtana linija i dalje važi');
});

// Ekran: divizija 9 iznad brigada 1 i 2, brigada 3 je zasebna.
const map = { cols: COLS, rows: 24, landCells: cells, holders: cells.map(() => 1), cellKm2: 100 };
const positions = createPositions(map);
const row = (id, kind, parentId, group = {}) => ({ id, kind, parentId, name: `F${id}`, city: 'Polazni', group: { unitType: 'infantry', zone: 'active', engagedBattleId: null, mapArea: null, ...group } });
const node = (id, cell, extra = {}) => ({ id, type: 'unit', stateId: 1, armyId: 3, cell, order: null, soldiers: 300, ...extra });
const record = { map, battles: [], airBases: [], cities: [city(1, 9, 12), city(2, 17, 12), city(3, 21, 8), city(4, 21, 16), city(5, 30, 12)] };
const territory = {
  ownerByCell: owners, areas: [1, 2, 3].map((id) => ({ id, cells: cellsOf(owners, id) })), colorById: new Map([[1, '#111'], [2, '#222'], [3, '#333']]),
  areaByUnit: new Map([[11, 1], [21, 2], [22, 2], [31, 3]])
};
const makeRows = (groups = {}) => [row(9, 'formation', null, groups[9]), row(1, 'formation', 9, groups[1]), row(11, 'unit', 1), row(2, 'formation', 9, groups[2]), row(21, 'unit', 2, groups[21]), row(22, 'unit', 2), row(3, 'formation', null, groups[3]), row(31, 'unit', 3)];
const nodes = [node(11, cellAt(9, 12)), node(21, cellAt(17, 12)), node(22, cellAt(21, 8)), node(31, cellAt(30, 12))];
const context = { territory, record, positions, stateIds: new Set([1]), colorById: territory.colorById, isPeace: true, canMove: () => true, nodes };
const current = dragBy(grab('1-2'), 5).ownerByCell;

test('prijedlog navodi ko kreće, koliko ko dobija i zašto neko ostaje', () => {
  const free = planBorders({ ...context, base: owners, current, rows: makeRows() });
  assert.deepEqual(free.changedIds, [1, 2]);
  assert.deepEqual(free.moves.map((move) => [move.memberId, move.order]), [[11, { type: 'garrison', targetCityId: 2 }], [21, { type: 'garrison', targetCityId: 4 }]]);
  const [first, second] = free.changes;
  assert.ok(first.after > first.before);
  assert.equal(first.after - first.before, second.before - second.after);
  const engaged = planBorders({ ...context, base: owners, current, rows: makeRows({ 21: { engagedBattleId: 5 } }) });
  assert.deepEqual([engaged.moves, engaged.fixed], [[], [{ id: 21, name: 'F21', reason: 'u bici' }]]);
  const foreign = planBorders({ ...context, base: owners, current, rows: makeRows(), canMove: (entry) => entry.id !== 21 });
  assert.equal(foreign.fixed[0].reason, 'nije pod tvojom komandom');
  assert.deepEqual(planBorders({ ...context, base: owners, current: owners, rows: makeRows() }).moves, []);
});

test('polazi se od zadatih prostora, a server dobija i susjede i više formacije čiji se prostor mijenja', () => {
  const saved = new Map(owners).set(cellAt(15, 12), 1);
  const rows = makeRows({ 1: { mapArea: toCellArea(cellsOf(saved, 1)) }, 9: { mapArea: toCellArea([...cellsOf(owners, 1), ...cellsOf(owners, 2)]) } });
  const base = buildBorderBase({ territory, rowById: new Map(rows.map((entry) => [entry.id, entry])), positions });
  assert.equal(base.get(cellAt(15, 12)), 1);
  assert.equal(base.size, owners.size);
  const edge = grab('2-3');
  const moved = createBorderDrag({ grid, ownerByCell: base, pair: edge.pair, from: edge.point })(shift(edge, -5)).ownerByCell;
  const proposal = planBorders({ ...context, base, current: moved, rows });
  const areas = new Map(listAreaChanges({ territory, base, current: moved, plan: proposal, rows, positions, ownCells: cells }).map((entry) => [entry.groupId, listAreaCells(entry.area)]));
  assert.deepEqual([...areas.keys()].sort(), [2, 3, 9]);
  assert.equal(areas.get(2).length + areas.get(3).length + cellsOf(moved, 1).length, cells.length);
  assert.deepEqual([...areas.get(9)].sort((a, b) => a - b), [...cellsOf(moved, 1), ...cellsOf(moved, 2)].sort((a, b) => a - b), 'divizija gubi ono što je izgubila njena brigada');
  assert.equal(resolveMinCells(territory, base).get(2), 2);
  assert.equal(resolveHeldShare({ current: moved, predicted: moved, changedIds: [2, 3] }), 1);
  assert.ok(resolveHeldShare({ current: moved, predicted: owners, changedIds: [2, 3] }) < 1);
});

test('„Rasporedi ponovo“ za pomjeren prostor vraća samo onoga ko je van njega', () => {
  const rows = makeRows();
  const input = { ...context, rows, layout: [], mapUnits: { nodes }, formationId: 2 };
  const back = planAreaReturn({ ...input, points: toCellArea(cellsOf(current, 2)) });
  assert.deepEqual(back.moves.map((move) => move.memberId), [21]);
  assert.equal(back.usesSaved, true);
  assert.equal(planAreaReturn({ ...input, points: { cells: [[0, 1]] } }).hasTerritory, false);
});

test('ploča pokazuje dobitak, gubitak i jednu potvrdu, a Karta drži zadatak dok se granica ne potvrdi ili poništi', () => {
  const { resolveTask } = load('utils/armyTaskUi.js');
  assert.equal(resolveTask({ home: 'formations', hasSelection: true, isBorderActive: true }), 'borders');
  assert.match(load('utils/armyGroupBatchUi.js').describeGroupBatch({ action: 'borders', orders: [1, 2] })(null, {}), /Nove granice su zadate\. Kreće jedinica: 2\./);
  const BorderTask = load('components/army/task/BorderTask.jsx').default;
  const proposal = planBorders({ ...context, base: owners, current, rows: makeRows() });
  const borders = { plan: proposal, heldShare: 0.7, limitedName: '', isDragging: false, isReady: true, stepCount: 1 };
  const render = (extra) => renderInRouter(React.createElement(BorderTask, { isSaving: false, work: { formations: { summary: { roots: [] } }, back() {}, panelRef: null }, borders: { ...borders, ...extra } }));
  const html = render({});
  assert.match(html, /Nove granice[\s\S]*F1<[\s\S]*\+[\d.]+ km²[\s\S]*F2<[\s\S]*−[\d.]+ km²[\s\S]*F21[\s\S]*Polazni → G4[\s\S]*70(<!-- -->)?%[\s\S]*Poništi[\s\S]*Potvrdi granice \(2\)/);
  assert.doesNotMatch(html, /Odustani/);
  assert.match(render({ stepCount: 2, limitedName: 'F2' }), /F2(<!-- -->)? mora zadržati prostor[\s\S]*Poništi zadnje[\s\S]*Odustani/);
  assert.match(render({ isDragging: true }), /disabled=""[^>]*>Potvrdi granice/);
});
