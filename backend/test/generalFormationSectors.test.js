import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../shared/map/hexGrid.js';
import { buildStateZones } from '../../shared/map/responsibilityZones.js';
import { isZoneContiguous } from '../../shared/map/zoneConnect.js';
import { planMoveFight } from '../../shared/military/generalMoveFightPlanner.js';
import { planFormationSectors } from '../../shared/military/generalFormationSectors.js';

// Issue #690: AI general drzi brigade, divizije i armije u povezanim teritorijalnim zonama.
const COLS = 40;
const ROWS = 24;
const cellOf = (col, row) => row * COLS + col;
const BASE = cellOf(4, 12);
const GROUND = 100;
const WEST = 90;
const EAST = 91;
const DIV = 80;

const CITIES = [
  ['Prijestonica', 4, 12], ['Zapad sjever', 6, 4], ['Zapad jug', 6, 20],
  ['Istok centar', 34, 12], ['Istok sjever', 32, 4], ['Istok jug', 32, 20]
];

function unit(id, cell, parentId, extra = {}) {
  return {
    id, armyId: 10, stateId: 1, parentId, unitType: 'infantry', cell, strength: 100, personnel: 100,
    order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false, ...extra
  };
}

function garrison(world, name) {
  const city = world.cities.find((entry) => entry.name === name);
  return { type: 'garrison', issuedBy: 'general', target: { cityId: city.id, cell: city.cell } };
}

function buildWorld(units, holdings = []) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), 1);
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell, baseCell: BASE,
    relations: { enemies: { 1: [] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(), isAllowed: () => true, relationOf: () => 0,
    rules: { airBaseRadiusKm: 100 }, airBases: [], battles: [], cellCounts: new Map(), stateNames: {},
    goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 20 } }],
    cities: CITIES.map(([name, col, row], index) => ({ id: index + 1, stateId: 1, name, cell: cellOf(col, row) })),
    units, armyUnits: units,
    armyGroups: [
      { id: GROUND, parentId: null, type: 'holding', isDefault: false, isBranch: true, branchKind: 'ground' },
      ...holdings,
      ...units.map((entry) => ({ id: entry.id, parentId: entry.parentId, type: 'unit', isDefault: false, unitType: entry.unitType }))
    ]
  };
}

const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };
const landCells = Array.from({ length: COLS * ROWS }, (_value, index) => index);
const holderKeys = landCells.map(() => '1');

function applyGarrisons(world, plan) {
  plan.actions.filter(({ payload }) => payload.type === 'garrison').forEach((action) => {
    const city = world.cities.find(({ id }) => id === action.payload.targetCityId);
    action.unitIds.forEach((id) => {
      const own = world.armyUnits.find((entry) => entry.id === id);
      own.cell = city.cell;
      own.order = { type: 'garrison', issuedBy: 'general', target: { cityId: city.id, cell: city.cell } };
    });
  });
}

function zoneNodes(world) {
  return world.armyGroups.filter((group) => !group.isBranch).map((group) => ({
    id: group.id,
    parentId: group.parentId === GROUND ? null : group.parentId,
    stateId: 1,
    type: group.type,
    level: group.type === 'holding' ? 1 : 0,
    cell: group.type === 'unit' ? world.armyUnits.find((unit) => unit.id === group.id)?.cell ?? null : null,
    soldiers: 100,
    personnel: 100,
    unitType: group.unitType ?? 'infantry'
  }));
}

test('sektori dvije brigade dijele teritoriju na povezane komade', () => {
  const units = [1, 2, 3].map((id) => unit(id, cellOf(6, 12), WEST))
    .concat([4, 5, 6].map((id) => unit(id, cellOf(32, 12), EAST)));
  const world = buildWorld(units, [
    { id: WEST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false },
    { id: EAST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false }
  ]);
  const { sectors, territory } = planFormationSectors(world);
  assert.ok(isZoneContiguous(world.grid, sectors.get(WEST), territory));
  assert.ok(isZoneContiguous(world.grid, sectors.get(EAST), territory));
  assert.equal(sectors.get(WEST).length + sectors.get(EAST).length, territory.length);
});

test('razbacana brigada u miru dobija garnizone u svom povezanom sektoru', () => {
  const units = [
    unit(1, cellOf(6, 4), WEST), unit(2, cellOf(34, 12), WEST), unit(3, cellOf(6, 20), WEST),
    unit(4, cellOf(32, 4), EAST), unit(5, cellOf(4, 12), EAST), unit(6, cellOf(32, 20), EAST)
  ];
  const world = buildWorld(units, [
    { id: WEST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false },
    { id: EAST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false }
  ]);
  const plan = planMoveFight(world, params);
  assert.ok(plan.notes.some((note) => note.includes('Teritorijalne zone formacija')));
  applyGarrisons(world, plan);
  const cityOf = (id) => world.armyUnits.find((entry) => entry.id === id).cell;
  const westCells = [1, 2, 3].map(cityOf);
  const eastCells = [4, 5, 6].map(cityOf);
  const westCols = westCells.map((cell) => cell % COLS);
  const eastCols = eastCells.map((cell) => cell % COLS);
  assert.ok(Math.max(...westCols) < 20 || Math.min(...westCols) >= 20, 'zapadna brigada ostaje na jednoj strani');
  assert.ok(Math.max(...eastCols) < 20 || Math.min(...eastCols) >= 20, 'istocna brigada ostaje na jednoj strani');
  const zones = buildStateZones({ grid: world.grid, landCells, holderKeys, nodes: zoneNodes(world), stateId: 1 });
  assert.ok(isZoneContiguous(world.grid, zones.get(WEST), landCells), 'zona zapadne brigade je povezana');
  assert.ok(isZoneContiguous(world.grid, zones.get(EAST), landCells), 'zona istocne brigade je povezana');
});

test('divizija dijeli svoj povezani sektor medju brigadama', () => {
  const units = [1, 2, 3].map((id) => unit(id, cellOf(6, 12), WEST))
    .concat([4, 5, 6].map((id) => unit(id, cellOf(32, 12), EAST)));
  const world = buildWorld(units, [
    { id: DIV, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false },
    { id: WEST, parentId: DIV, type: 'holding', isDefault: false, isBranch: false },
    { id: EAST, parentId: DIV, type: 'holding', isDefault: false, isBranch: false }
  ]);
  const { sectors, territory } = planFormationSectors(world);
  assert.deepEqual(sectors.get(DIV), territory);
  assert.ok(isZoneContiguous(world.grid, sectors.get(WEST), territory));
  assert.ok(isZoneContiguous(world.grid, sectors.get(EAST), territory));
});

test('u ratu jedinice van fronta dobijaju teritorijalni garnizon pozadine', () => {
  const units = [1, 2, 3, 4, 5, 6].map((id) => unit(id, BASE, id <= 3 ? WEST : EAST));
  const world = buildWorld(units, [
    { id: WEST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false },
    { id: EAST, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false }
  ]);
  world.enemyStates = new Set([2]);
  world.relations.enemies = { 1: [2] };
  world.holderByCell.forEach((holder, cell) => {
    if (cell % COLS >= 36) world.holderByCell.set(cell, 2);
  });
  world.cities.push({ id: 9, stateId: 2, name: 'Tudji', cell: cellOf(38, 12) });
  const plan = planMoveFight(world, params);
  const rear = plan.actions.filter((action) => action.reason.includes('teritorijalni raspored u ratu'));
  const front = plan.actions.filter((action) => action.payload.type === 'move' || action.payload.type === 'attack');
  assert.ok(front.length + rear.length > 0);
  assert.ok(!plan.actions.some((action) => action.reason.includes('mirnodopski raspored')));
});
