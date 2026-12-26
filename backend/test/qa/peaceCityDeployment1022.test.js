import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { cellCenterX, cellCenterY, createHexGrid } from '../../../shared/map/index.js';
import { planAreaDeployment } from '../../../shared/military/areaDeploymentPlanner.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// U miru svaki bataljon dobija grad, a u malom prostoru više njih dijeli isti (REQ-SW-1433, Issue #1022).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { planFormationArea } = load('utils/armyAreaUi.js');
const { listFieldUnits, listOwnCities, planFieldReturn } = load('utils/armyFieldUnitsUi.js');
const { createPositions } = load('utils/armyFormationPositionsUi.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { findSimulationArmyStructureById } = await import('../../src/repositories/simulationArmyStructureReadRepository.js');

const COLS = 40;
const grid = createHexGrid(COLS, 24);
const cellAt = (column, row) => row * COLS + column;
const cells = Array.from({ length: 30 * 16 }, (_, index) => cellAt(5 + (index % 30), 4 + Math.floor(index / 30)));
const pointOf = (cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)];
const unit = (id, cell = cellAt(0, 0), extra = {}) => ({ id, cell, needsCity: false, ...extra });
const brigade = (id, count) => ({ id, children: Array.from({ length: count }, (_, index) => unit(id * 10 + index)) });
const city = (id, column, row, population = 1000) => ({ id, cell: cellAt(column, row), population });
const plan = (root, cities, { area = cells, occupants = [] } = {}) => planAreaDeployment({
  grid, cells: area, root, cities: cities.filter((entry) => area.includes(entry.cell)), peace: { cities, occupants: new Map(occupants) }
});
const countByCity = (posts) => posts.reduce((counts, post) => ({ ...counts, [post.cityId]: (counts[post.cityId] ?? 0) + 1 }), {});
const settle = (node, posts) => (node.children ? { ...node, children: node.children.map((child) => settle(child, posts)) }
  : { ...node, cell: posts.find((post) => post.unitId === node.id)?.cell ?? node.cell });

test('u miru niko ne ide na teren, a u ratu bataljon bez slobodnog grada drži sredinu svog dijela', () => {
  const cities = [city(1, 10, 8), city(2, 25, 15)];
  const { posts } = plan(brigade(1, 4), cities);
  assert.equal(posts.length, 4);
  assert.deepEqual(countByCity(posts), { 1: 2, 2: 2 });
  const war = planAreaDeployment({ grid, cells, root: brigade(1, 4), cities });
  assert.equal(war.posts.filter((post) => post.cityId === null).length, 2);
});

test('brigada sa jednim gradom u prostoru drži sve bataljone u njemu', () => {
  const area = cells.filter((cell) => cell % COLS < 12);
  const { posts } = plan(brigade(1, 4), [city(1, 8, 8), city(2, 30, 10)], { area });
  assert.deepEqual(countByCity(posts), { 1: 4 });
  assert.ok(posts.every((post) => !post.isOutside));
});

test('slobodni gradovi idu prije dijeljenja, a veći grad prima više', () => {
  const free = plan(brigade(1, 3), [city(1, 8, 6), city(2, 20, 12), city(3, 30, 18)]);
  assert.deepEqual(countByCity(free.posts), { 1: 1, 2: 1, 3: 1 });
  const crowded = plan(brigade(1, 6), [city(1, 10, 8, 900000), city(2, 28, 15, 1000)]);
  assert.deepEqual(countByCity(crowded.posts), { 1: 4, 2: 2 });
  const taken = plan(brigade(1, 1), [city(1, 20, 12), city(2, 28, 12)], { occupants: [[cellAt(20, 12), 1]] });
  assert.deepEqual(countByCity(taken.posts), { 2: 1 }, 'grad druge formacije nije slobodan');
});

test('prostor bez grada koristi najbliži svoj grad i to se vidi u prijedlogu', () => {
  const area = cells.filter((cell) => cell % COLS < 12);
  const { posts, stranded } = plan(brigade(1, 2), [city(1, 14, 10), city(2, 33, 10)], { area });
  assert.deepEqual(countByCity(posts), { 1: 2 });
  assert.ok(posts.every((post) => post.isOutside));
  assert.deepEqual(stranded, []);
  assert.equal(plan(brigade(1, 2), []).posts.length, 2, 'država bez grada i dalje dobija raspored');
});

test('isti raspored daje isti rezultat, a ponovljen ne pokreće nikoga ni u miru ni u ratu', () => {
  const cities = [city(1, 8, 6, 50000), city(2, 15, 14), city(3, 22, 9, 200000), city(4, 31, 17)];
  const division = { id: 99, children: [brigade(1, 4), brigade(2, 2), brigade(3, 3)] };
  const areas = [cells, cells.filter((cell) => cell % COLS < 14), cells.filter((cell) => cell % COLS > 16 && cell < cellAt(0, 12)), cells.slice(0, 12)];
  areas.forEach((area, index) => {
    const first = plan(division, cities, { area });
    assert.deepEqual(plan(division, cities, { area }).posts, first.posts);
    assert.ok(plan(settle(division, first.posts), cities, { area }).posts.every((post) => post.isStaying), `mir, prostor ${index}`);
    const inside = cities.filter((entry) => area.includes(entry.cell));
    const war = planAreaDeployment({ grid, cells: area, root: division, cities: inside });
    assert.ok(planAreaDeployment({ grid, cells: area, root: settle(division, war.posts), cities: inside }).posts.every((post) => post.isStaying), `rat, prostor ${index}`);
  });
});

test('avijacija u bazi u prostoru ostaje u njoj, a bataljon ne zauzima bazu', () => {
  const base = cellAt(20, 12);
  const root = { id: 1, children: [unit(11, base, { needsCity: true, isAtBase: true }), unit(12)] };
  const { posts } = plan(root, [city(1, 10, 8)]);
  assert.deepEqual(posts.find((post) => post.unitId === 11), { unitId: 11, cell: base, cityId: null, isStaying: true, isOutside: false });
  assert.equal(posts.find((post) => post.unitId === 12).cityId, 1);
});

// Partija za ekran: svoja teritorija su kolone do 20, a gradovi 7 i 9.
const map = { cols: COLS, rows: 24, landCells: cells, holders: cells.map((cell) => (cell % COLS < 20 ? 1 : 2)) };
const positions = createPositions(map);
const row = (id, kind, parentId, group = {}) => ({ id, kind, parentId, name: `F${id}`, city: 'Polazni', group: { unitType: 'infantry', zone: 'active', engagedBattleId: null, ...group } });
const node = (id, cell, extra = {}) => ({ id, type: 'unit', stateId: 1, armyId: 3, cell, order: null, ...extra });
const record = { map, battles: [], airBases: [], cities: [
  { id: 7, name: 'Moj', stateId: 1, cell: cellAt(8, 8), population: 1000 }, { id: 9, name: 'Drugi', stateId: 1, cell: cellAt(17, 17), population: 1000 },
  { id: 8, name: 'Tuđi', stateId: 2, cell: cellAt(22, 15), population: 9000 }
] };
const stateIds = new Set([1]);

test('ekran u miru izdaje samo naređenja za gradove i kaže ko dijeli grad', () => {
  const rows = [row(1, 'formation', null), row(11, 'unit', 1), row(12, 'unit', 1), row(13, 'unit', 1)];
  const nodes = [11, 12, 13].map((id) => node(id, cellAt(12, 12)));
  const [left, top] = pointOf(cellAt(5, 4));
  const [right, bottom] = pointOf(cellAt(12, 13));
  const input = { record, rows, layout: [], mapUnits: { nodes }, positions, stateIds, formationId: 1, points: [[left, top], [right, top], [right, bottom], [left, bottom]] };
  const peace = planFormationArea({ ...input, isPeace: true });
  assert.ok(peace.moves.every((move) => move.order.type === 'garrison' && move.order.targetCityId === 7));
  assert.deepEqual(peace.moves.map((move) => [move.isShared, move.cityLoad]), [[true, 3], [true, 3], [true, 3]]);
  assert.ok(planFormationArea(input).moves.some((move) => move.order.type === 'move'), 'u ratu bataljon smije na teren');
  const AreaTaskPlan = load('components/army/task/AreaTaskPlan.jsx').default;
  const html = renderInRouter(React.createElement(AreaTaskPlan, { plan: peace, row: rows[0] }));
  assert.match(html, /isti grad dijele: (<!-- -->)?Moj \(jedinica: 3\)/);
  assert.match(html, /Polazni → Moj · dijeli grad/);
});

test('bataljon na terenu u miru dobija prijedlog grada; bitka, rezerva, avijacija i jedinica na putu u grad se ne prijavljuju', () => {
  const rows = [row(21, 'unit', 1), row(22, 'unit', 1), row(23, 'unit', 1, { engagedBattleId: 4 }), row(24, 'unit', 1, { zone: 'formation' }), row(25, 'unit', 1, { unitType: 'aviation' }), row(26, 'unit', 1), row(27, 'unit', 1), row(28, 'unit', 1)];
  const field = cellAt(9, 9);
  const nodes = [
    node(21, field), node(22, field), node(23, field), node(24, field), node(25, field),
    node(26, field, { order: { type: 'garrison', path: [field, cellAt(8, 8)] } }), node(27, cellAt(8, 8)), node(28, field, { deployment: { id: 1 } })
  ];
  const units = listFieldUnits({ rows, nodes, cities: record.cities });
  assert.deepEqual(units.map((entry) => entry.id), [21, 22]);
  const cities = listOwnCities(record, stateIds);
  assert.deepEqual(cities.map((entry) => entry.name), ['Moj', 'Drugi']);
  const targets = planFieldReturn({ units, nodes, cities, stateIds, positions });
  assert.deepEqual(targets.map((entry) => entry.cityName), ['Moj', 'Moj'], 'blizak zauzet grad je bolji od dalekog');
  assert.deepEqual(planFieldReturn({ units, nodes, cities: [], stateIds, positions }), []);
});

test('napomena nudi slanje u grad i ne blokira ručno naređenje', () => {
  const FieldUnitsNotice = load('components/army/task/FieldUnitsNotice.jsx').default;
  const formations = { fieldReturn: [{ id: 21, name: 'F21', node: node(21, 1), cityId: 7, cityName: 'Moj', km: 12 }, { id: 22, name: 'F22', node: node(22, 1), cityId: 9, cityName: 'Drugi', km: 30 }], mapUnits: { isBusy: false }, selection: {} };
  const render = (props) => renderInRouter(React.createElement(FieldUnitsNotice, { formations, simulationId: 1, isSaving: false, ...props }));
  assert.match(render({}), /Mir: (<!-- -->)?2 bataljona su(<!-- -->)? van grada\.[\s\S]*Moj, Drugi[\s\S]*Pošalji u gradove[\s\S]*Izaberi ih/);
  assert.match(render({ onlyIds: new Set([21]) }), /1 bataljon je(<!-- -->)? van grada[\s\S]*Pošalji u grad</);
  assert.equal(render({ onlyIds: new Set([99]) }), '');
});

test('vojska zna da li je u ratu', async () => {
  const simulationId = await createEconomySimulation();
  const [stateId, enemyId] = [await stateIdByName(simulationId, 'Sever'), await stateIdByName(simulationId, 'Jug')];
  await createSimulationArmyRecord(simulationId, { name: 'Vojska', stateId });
  const [{ id: armyId }] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  assert.equal((await findSimulationArmyStructureById(simulationId, armyId)).isAtWar, false);
  const war = await run(`INSERT INTO simulation_wars (simulation_id, name, side_a_name, side_b_name, start_turn_number, start_year, start_month)
    VALUES (?, 'Rat', 'A', 'B', 0, 1950, 1);`, [simulationId]);
  for (const [participantId, side] of [[stateId, 'A'], [enemyId, 'B']]) {
    await run(`INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, joined_turn_number, joined_year, joined_month)
      VALUES (?, ?, ?, 'x', 'state', ?, 0, 1950, 1);`, [simulationId, war.lastID, participantId, side]);
  }
  assert.equal((await findSimulationArmyStructureById(simulationId, armyId)).isAtWar, true);
});
