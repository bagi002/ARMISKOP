import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planHierarchy } from '../../../shared/military/generalHierarchyPlanner.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { resolvePeaceDistricts } from '../../../shared/military/generalPeaceDistricts.js';

// REQ-SW-812 (Issue #236, #242): vojni okruzi u miru.
const COLS = 60;
const ROWS = 30;
const cellOf = (col, row) => row * COLS + col;
const BASE = cellOf(5, 15);
const GROUND = 100;

const CITIES = [
  ['Prijestonica', 5, 15], ['Zapad sjever', 8, 5], ['Zapad jug', 8, 25],
  ['Istok centar', 50, 15], ['Istok sjever', 47, 5], ['Istok jug', 47, 25]
];

function unit(id, cell, unitType = 'infantry', extra = {}) {
  return { id, armyId: 10, stateId: 1, parentId: GROUND, unitType, cell, strength: 100, order: null,
    engagedBattleId: null, zone: 'active', phase: null, baseBound: false, ...extra };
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
const armyOf = (world) => ({ groups: world.armyGroups.map((group) => ({ ...group, name: `G${group.id}`, zone: 'active' })) });
const isEast = (world, cityId) => world.cities.find(({ id }) => id === cityId).name.startsWith('Istok');

test('broj okruga prati broj jedinica; prvi okrug ima sjediste u prijestonici', () => {
  const two = resolvePeaceDistricts(buildWorld([1, 2, 3, 4, 5, 6].map((id) => unit(id, BASE))));
  const [districts] = [...two.byComponent.values()];
  assert.equal(districts.length, 2);
  assert.equal(districts[0].hq.label, 'Prijestonica');
  assert.ok(districts[1].hq.label.startsWith('Istok'));
  const one = resolvePeaceDistricts(buildWorld([1, 2].map((id) => unit(id, BASE))));
  assert.equal([...one.byComponent.values()][0].length, 1);
});

test('raspored: svaki okrug dobija svoj dio jedinica, a jedinice ostaju u gradovima svog okruga', () => {
  const world = buildWorld([1, 2, 3, 4, 5, 6].map((id) => unit(id, BASE)));
  const moves = planMoveFight(world, params).actions.filter(({ payload }) => payload.type === 'garrison');
  assert.equal(moves.length, 6);
  assert.equal(moves.filter(({ payload }) => isEast(world, payload.targetCityId)).length, 3);
});

test('brigada ostaje u okrugu vecine svojih jedinica', () => {
  const units = [1, 2, 3, 4, 5, 6].map((id) => unit(id, BASE, 'infantry', { parentId: id <= 3 ? 90 : GROUND }));
  const world = buildWorld(units, [{ id: 90, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false }]);
  units[0].order = garrison(world, 'Istok centar');
  units[1].order = garrison(world, 'Istok sjever');
  const moves = planMoveFight(world, params).actions.filter(({ payload }) => payload.type === 'garrison');
  const brigade = moves.filter(({ groupId }) => groupId <= 3);
  assert.ok(brigade.every(({ payload }) => isEast(world, payload.targetCityId)), 'cijela brigada u istocnom okrugu');
});

test('slobodne manevarske jedinice se uparuju u istom okrugu, da nastane brigada', () => {
  const units = [unit(1, BASE), unit(2, BASE), unit(3, BASE, 'artillery'), unit(4, BASE, 'artillery'),
    unit(5, BASE, 'artillery'), unit(6, BASE, 'artillery')];
  const world = buildWorld(units);
  const moves = planMoveFight(world, params).actions.filter(({ payload }) => payload.type === 'garrison');
  const sides = moves.filter(({ groupId }) => groupId <= 2).map(({ payload }) => isEast(world, payload.targetCityId));
  assert.equal(new Set(sides).size, 1, 'oba manevarska bataljona su u istom okrugu');
});

test('grupisanje u miru: brigada od jedinica istog okruga i preko 150 km, ali ne preko granice okruga', () => {
  const units = [1, 2, 3, 4, 5, 6].map((id) => unit(id, BASE));
  const world = buildWorld(units);
  ['Prijestonica', 'Zapad sjever', 'Zapad jug', 'Istok centar', 'Istok sjever', 'Istok jug']
    .forEach((name, index) => { units[index].order = garrison(world, name); });
  const groups = planHierarchy(armyOf(world), world).filter(({ kind }) => kind === 'group');
  assert.equal(groups.length, 2);
  const sorted = groups.map(({ memberIds }) => [...memberIds].sort()).sort((left, right) => left[0] - right[0]);
  assert.deepEqual(sorted, [[1, 2, 3], [4, 5, 6]]);
});

test('Issue #246: ostatak okruga cini manju brigadu, a visak se pripaja najblizoj brigadi drugog okruga', () => {
  const units = [1, 2, 3].map((id) => unit(id, BASE, 'infantry', { parentId: 90 }))
    .concat([unit(4, BASE), unit(5, BASE, 'artillery'), unit(6, BASE, 'artillery')]);
  const world = buildWorld(units, [{ id: 90, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false }]);
  ['Prijestonica', 'Zapad sjever', 'Zapad jug', 'Istok centar', 'Istok sjever', 'Istok jug']
    .forEach((name, index) => { units[index].order = garrison(world, name); });
  const actions = planHierarchy(armyOf(world), world);
  const local = actions.filter(({ kind }) => kind === 'group').map(({ memberIds }) => [...memberIds].sort());
  assert.deepEqual(local, [[4, 5]], 'ostatak okruga cini manju brigadu (manevarska + jedna podrska)');
  const attached = actions.filter(({ kind, parentGroupId }) => kind === 'attach' && parentGroupId === 90).map(({ groupId }) => groupId);
  assert.deepEqual(attached, [6], 'preostala podrska ide u najblizu brigadu drugog okruga');
});
