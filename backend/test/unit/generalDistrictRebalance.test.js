import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planHierarchy } from '../../../shared/military/generalHierarchyPlanner.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { isSevereImbalance } from '../../../shared/military/generalDistrictRebalance.js';

// REQ-SW-898 (Issue #388): teritorijalni rebalans okruga i reorganizacija po okruzima.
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

const WEST = ['Prijestonica', 'Zapad sjever', 'Zapad jug'];
const brigade = (id, name) => ({ id, parentId: GROUND, type: 'holding', isDefault: false, isBranch: false, name });

// Brigade 90, 91 (i 92) sa po 3 bataljona, svi sa garnizonom na zapadu.
function westBrigades(count, extra = {}) {
  const units = [];
  for (let index = 0; index < count * 3; index += 1) {
    units.push(unit(index + 1, BASE, 'infantry', { parentId: 90 + Math.floor(index / 3) }));
  }
  const world = buildWorld(units, Array.from({ length: count }, (_, index) => brigade(90 + index, `${index + 1}. brigada`)));
  units.forEach((entry, index) => { entry.order = garrison(world, WEST[index % 3]); });
  return Object.assign(world, extra);
}

test('tezak disbalans: okrug bez jedinica i okrug sa dvostrukim udjelom', () => {
  assert.equal(isSevereImbalance([3, 3], [6, 0]), true);
  assert.equal(isSevereImbalance([3, 3], [4, 2]), false, 'mali visak ne pokrece rebalans');
  assert.equal(isSevereImbalance([3, 2, 3], [13, 0, 3]), true, 'Kicevo 13 naspram udjela 3, Zenica prazna');
});

test('prepun okrug: cijela brigada prelazi u okrug sa manjkom i ne raspada se', () => {
  const world = westBrigades(2);
  const plan = planMoveFight(world, params);
  const moves = plan.actions.filter(({ payload }) => payload.type === 'garrison');
  const east = (ids) => ids.map((id) => moves.find(({ groupId }) => groupId === id))
    .filter(Boolean).filter(({ payload }) => isEast(world, payload.targetCityId)).length;
  const eastCounts = [east([1, 2, 3]), east([4, 5, 6])].sort();
  assert.deepEqual(eastCounts, [0, 3], 'jedna brigada ostaje, druga cijela ide na istok');
  assert.ok(plan.notes.some((note) => note.startsWith('Teritorijalni rebalans (težak disbalans okruga)')));
});

test('bez teskog disbalansa i van reorganizacije brigada ostaje u svom okrugu', () => {
  const units = [1, 2, 3, 4].map((id) => unit(id, BASE, 'infantry', { parentId: 90 }))
    .concat([unit(5, BASE), unit(6, BASE)]);
  const world = buildWorld(units, [brigade(90, '1. brigada')]);
  [0, 1, 2, 3].forEach((index) => { units[index].order = garrison(world, WEST[index % 3]); });
  ['Istok centar', 'Istok jug'].forEach((name, index) => { units[4 + index].order = garrison(world, name); });
  const plan = planMoveFight(world, params);
  const moved = plan.actions.filter(({ groupId, payload }) => groupId <= 4 && payload.type === 'garrison' && isEast(world, payload.targetCityId));
  assert.equal(moved.length, 0);
  assert.ok(!plan.notes.some((note) => note.startsWith('Teritorijalni rebalans')));
});

test('reorganizacija: prazan okrug dobija par bataljona iz brigada prepunog okruga', () => {
  const world = westBrigades(3);
  const actions = planHierarchy(armyOf(world), world);
  const released = actions.filter(({ kind, reason }) => kind === 'attach' && reason.startsWith('Teritorijalna reorganizacija'));
  assert.equal(released.length % 2, 0, 'odvajaju se parovi');
  assert.ok(released.length >= 2);
  const parents = released.map(({ groupId }) => world.units.find(({ id }) => id === groupId).parentId);
  assert.equal(new Set(parents).size, released.length, 'jedan bataljon po brigadi; brigada zadrzava 2');
  const grouped = actions.filter(({ kind }) => kind === 'group').flatMap(({ memberIds }) => memberIds);
  assert.ok(released.every(({ groupId }) => !grouped.includes(groupId)), 'odvojeni se ne grupisu u istom potezu');
});

test('reorganizacija ne dira brigade kada nijedan okrug nije prazan van perioda reorganizacije', () => {
  const units = [1, 2, 3].map((id) => unit(id, BASE, 'infantry', { parentId: 90 }))
    .concat([4, 5, 6].map((id) => unit(id, BASE, 'infantry', { parentId: 91 })));
  const world = buildWorld(units, [brigade(90, '1. brigada'), brigade(91, '2. brigada')]);
  ['Prijestonica', 'Zapad sjever', 'Zapad jug', 'Istok centar', 'Istok sjever', 'Istok jug']
    .forEach((name, index) => { units[index].order = garrison(world, name); });
  const released = planHierarchy(armyOf(world), world).filter(({ reason }) => reason?.startsWith('Teritorijalna reorganizacija'));
  assert.equal(released.length, 0);
});
