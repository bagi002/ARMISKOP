import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { STATE_BUDGET, planUprisingMigration, resolveNationalityTurn } from '../../../shared/economy/index.js';
import { planExileBudgetTransfers, resolveRebelFormationScale } from '../../../shared/government/index.js';
import { planGuerrillaMoves } from '../../../shared/military/generalGuerrillaPlanner.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';
import { resolveDefaultPersonnel } from '../../../shared/weapons/unitFormationPolicy.js';

// Issue #356 (REQ-SW-881..884): gradjanski rat - manji bataljoni, pokrivanje gradova, izbjegavanje
// velikih bitaka, budzet samo za vojsku i selidba naroda izmedju ustanika i napadnute drzave.
const COLS = 40;
const ROWS = 40;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);

function unit(id, stateId, cell, strength = 100, extra = {}) {
  return {
    id, armyId: stateId * 10, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null,
    engagedBattleId: null, zone: 'active', phase: null, baseBound: false, ...extra
  };
}

function baseWorld({ ours, enemies = [], cities, holderOf, extra = {} }) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), holderOf(col, row));
  return {
    armyId: 10, stateId: 1, grid, holderByCell, relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true, rules: { airBaseRadiusKm: 100, retreatKm: 30, contactKm: 30 },
    baseCell: null, cities, airBases: [], units: [...ours, ...enemies], armyUnits: ours,
    armyGroups: ours.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], cellCounts: new Map(), stateNames: { 2: 'Vlast' }, goals: [], ...extra
  };
}

const params = { reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5, reinforceKm: 200, reinforceRatio: 1.2, airRatio: 1, allowRetreat: true };

test('ustanicka vojska ima upola manje bataljone dok traje rat iz ustanka', () => {
  assert.equal(resolveRebelFormationScale({ exile: true }), 0.5);
  assert.equal(resolveRebelFormationScale({ exile: false, uprisingWarActive: true }), 0.5);
  assert.equal(resolveRebelFormationScale({ exile: false, uprisingWarActive: false }), 1);
  assert.equal(resolveDefaultPersonnel('infantry', 0.5), 300);
  assert.equal(resolveDefaultPersonnel('special', 0.1), 50);
  assert.equal(resolveDefaultPersonnel('infantry'), 600);
});

test('gerila prije ustanka pokriva sve gradove ustanka, veci prvi', () => {
  const cities = [
    { id: 1, name: 'Veliki', cell: cellOf(10, 10), population: 90000 },
    { id: 2, name: 'Srednji', cell: cellOf(20, 10), population: 40000 },
    { id: 3, name: 'Mali', cell: cellOf(30, 10), population: 9000 },
    { id: 4, name: 'Tudji', cell: cellOf(30, 30), population: 200000 }
  ];
  const ours = [unit(1, 1, cellOf(10, 10)), unit(2, 1, cellOf(10, 11)), unit(3, 1, cellOf(11, 11))];
  const world = baseWorld({
    ours, cities, holderOf: () => 3,
    extra: { enemyStates: new Set(), guerrilla: { hostStateId: 3, refugeStates: new Set(), kinShareByCity: new Map([[1, 0.6], [2, 0.5], [3, 0.4], [4, 0.1]]) } }
  });
  const plan = planGuerrillaMoves(world, {});
  const targets = plan.actions.map((action) => action.payload.targetCell).sort();
  // Jedinica 1 vec stoji u Velikom; druge dvije idu u Srednji i Mali, ne u grad bez naseg naroda.
  assert.deepEqual(targets, [cellOf(20, 10), cellOf(30, 10)].sort());
  assert.ok(plan.notes.some((note) => note.includes('pokriveno 3/3')));
});

test('ustanici drze svoje gradove i napadaju samo slabo branjene gradove', () => {
  const cities = [
    { id: 1, name: 'Nas', cell: cellOf(5, 20), population: 50000 },
    { id: 2, name: 'Slab', cell: cellOf(15, 20), population: 30000 },
    { id: 3, name: 'Tvrdjava', cell: cellOf(15, 5), population: 80000 }
  ];
  const ours = [unit(1, 1, cellOf(5, 21)), unit(2, 1, cellOf(10, 20)), unit(3, 1, cellOf(10, 6))];
  const enemies = [unit(20, 2, cellOf(15, 5), 1000), unit(21, 2, cellOf(15, 20), 40)];
  const world = baseWorld({
    ours, enemies, cities, holderOf: (col) => (col < 8 ? 1 : 2),
    extra: { insurgency: { targetStateId: 2, kinShareByCity: new Map([[2, 0.3], [3, 0.2]]) } }
  });
  const plan = planMoveFight(world, params);
  const payloads = plan.actions.map((action) => action.payload);
  assert.ok(payloads.some((payload) => payload.type === 'garrison' && payload.targetCityId === 1));
  assert.ok(payloads.some((payload) => payload.type === 'attack' && payload.targetCityId === 2));
  assert.ok(!payloads.some((payload) => payload.targetCityId === 3 && payload.type === 'attack'));
  assert.ok(plan.notes.some((note) => note.includes('jaka odbrana, bez napada: 1')));
});

test('ustanici napustaju bitku kada nemaju bar jednaku snagu', () => {
  const ours = [unit(1, 1, cellOf(5, 20), 100, { engagedBattleId: 7 })];
  const world = baseWorld({
    ours, cities: [], holderOf: (col) => (col < 8 ? 1 : 2),
    extra: {
      insurgency: { targetStateId: 2, kinShareByCity: new Map() },
      battles: [{ id: 7, cell: cellOf(6, 20), name: 'Bitka', ourStrength: 100, enemyStrength: 160, ourReference: 100, breakRatio: 0.3, armyUnitIds: [1] }]
    }
  });
  const plan = planMoveFight(world, params);
  assert.deepEqual(plan.actions.map((action) => action.payload.type), ['retreat']);
});

test('narod ustanika se seli u gradove ustanika, ostali iz njih', () => {
  const cities = [
    { stateId: 2, population: 10000, isOccupied: false },
    { stateId: 1, population: 1000, isOccupied: true }
  ];
  const compositions = [new Map([[20, 8000], [10, 2000]]), new Map([[10, 600], [20, 400]])];
  const groups = planUprisingMigration(cities, compositions, [{ stateId: 1, targetStateId: 2, nationalityId: 10 }]);
  const turn = resolveNationalityTurn({ compositions, deaths: [0, 0], birthCompositions: [], channels: [groups] });
  assert.equal(turn.compositions[0].get(10), 2000 - 60 + 0);
  assert.equal(turn.compositions[1].get(10), 600 + 60);
  assert.equal(turn.compositions[1].get(20), 400 - 12);
  assert.equal(turn.compositions[0].get(20), 8000 + 12);
});

test('ustanicka vlada sav visak preko obaveza prebacuje u vojsku', () => {
  const transfers = planExileBudgetTransfers({
    balances: { [STATE_BUDGET.EDUCATION]: 1000, [STATE_BUDGET.INFRASTRUCTURE]: 500 },
    mandatoryNext: { [STATE_BUDGET.INFRASTRUCTURE]: 25 },
    insurgent: true
  });
  assert.deepEqual(transfers, [
    { from: STATE_BUDGET.EDUCATION, to: STATE_BUDGET.MILITARY, amount: 1000 },
    { from: STATE_BUDGET.INFRASTRUCTURE, to: STATE_BUDGET.MILITARY, amount: 400 }
  ]);
});
