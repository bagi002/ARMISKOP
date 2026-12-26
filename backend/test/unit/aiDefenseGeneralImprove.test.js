import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import {
  armyCoversEnemy,
  assignEnemiesToArmies,
  forceRatioVersus,
  isManaged,
  planArmyBalance,
  planArmyGoals,
  planCreateArmy,
  planMoveFight
} from '../../../shared/military/index.js';

// REQ-SW-559: bolje odluke ministra odbrane i generala.
const COLS = 40;
const ROWS = 40;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);

const params = {
  enableGenerals: true, attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, liberate: true,
  counterAttack: true, counterAttackPercent: 150, prepareForWar: true
};

test('ministar preuzima prazne i GM-only defend_state ciljeve', () => {
  assert.equal(isManaged({ goals: [] }), true);
  assert.equal(isManaged({ goals: [{ kind: 'defend_state', setBy: 'gm' }] }), true);
  assert.equal(isManaged({ goals: [{ kind: 'attack_state', setBy: 'gm', params: { targetStateId: 2 } }] }), false);
  assert.equal(isManaged({ goals: [{ kind: 'defend_state', setBy: 'minister' }] }), true);
});

test('defend_state sam ne pokriva front za createArmy', () => {
  const world = {
    stateId: 1, stateName: 'Mi', grid, holderByCell: new Map([[1, 1], [2, 2]]),
    ownStates: new Set([1]), enemies: new Set([2]),
    stateNames: new Map([[1, 'Mi'], [2, 'Nep']]),
    armies: [{ armyId: 10, name: 'V1', goals: [{ kind: 'defend_state', setBy: 'minister' }] }],
    cities: []
  };
  assert.equal(armyCoversEnemy(world, world.armies[0], 2), false);
  const plan = planCreateArmy(world, { maxArmies: 4, coverFronts: true }, ['V1'], ['V1', 'V2'], 2);
  assert.deepEqual(plan.actions.map((action) => action.name), ['V2'], 'scenario predviđa još jednu vojsku za nepokriven front');
  // Issue #119: bez predvidjene druge vojske novi front ide postojecoj.
  assert.deepEqual(planCreateArmy(world, { maxArmies: 4, coverFronts: true }, ['V1'], ['V1'], 1).actions, []);
});

test('kontranapad gleda snagu vs tog neprijatelja, ne zbir svih', () => {
  const world = {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set([2, 3]), aggressorAgainst: new Set(),
    stateNames: new Map([[2, 'Slab'], [3, 'Jak']]), cities: [
      { id: 20, cell: cellOf(35, 20), holderStateId: 2, officialStateId: 2 },
      { id: 30, cell: cellOf(35, 5), holderStateId: 3, officialStateId: 3 }
    ],
    armyPoints: new Map([[1, 200], [2, 50], [3, 400]]),
    armies: [{ armyId: 10, name: 'V1', baseCell: cellOf(5, 20), goals: [] }]
  };
  assert.ok(forceRatioVersus(world, 2) >= 3);
  assert.ok(forceRatioVersus(world, 3) < 1);
  const goals = planArmyGoals(world, params).actions[0].goals;
  assert.ok(goals.some((goal) => goal.kind === 'attack_state' && goal.params.targetStateId === 2));
  assert.ok(goals.some((goal) => goal.kind === 'defend_border' && goal.params.targetStateId === 3));
});

test('dva neprijatelja dijele se na dvije vojske', () => {
  const far = { armyId: 10, name: 'Zapad', baseCell: cellOf(2, 5), goals: [] };
  const nearEast = { armyId: 11, name: 'Istok', baseCell: cellOf(30, 20), goals: [] };
  const world = {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set([2, 3]), aggressorAgainst: new Set(),
    stateNames: new Map([[2, 'Istok'], [3, 'Sjever']]), cities: [
      { id: 20, cell: cellOf(35, 20), holderStateId: 2, officialStateId: 2 },
      { id: 30, cell: cellOf(5, 35), holderStateId: 3, officialStateId: 3 }
    ],
    armyPoints: new Map([[1, 100], [2, 100], [3, 100]]),
    armies: [far, nearEast]
  };
  const assigned = assignEnemiesToArmies(world, world.armies);
  assert.equal(assigned.get(10).length + assigned.get(11).length, 2);
  assert.ok(assigned.get(10).length >= 1 && assigned.get(11).length >= 1);
});

test('balance ne guliti prvo napadacku vojsku', () => {
  const armies = [
    {
      armyId: 1, name: 'Napad', unitCount: 6, weaponCount: 1, openProcurement: 0, balance: 0,
      atWar: true, hasAttackGoal: true,
      units: [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `U${id}`, movable: true }))
    },
    {
      armyId: 2, name: 'Mir', unitCount: 8, weaponCount: 1, openProcurement: 0, balance: 0,
      atWar: false, hasAttackGoal: false,
      units: [10, 11, 12, 13, 14, 15, 16, 17].map((id) => ({ id, name: `U${id}`, movable: true }))
    },
    {
      armyId: 3, name: 'Slaba', unitCount: 0, weaponCount: 0, openProcurement: 0, balance: 0,
      atWar: false, hasAttackGoal: false, units: []
    }
  ];
  const plan = planArmyBalance(armies, { moveUnits: true, minUnits: 2, donorKeepUnits: 4, deleteEmpty: false }, true);
  assert.equal(plan.actions.length, 2);
  assert.ok(plan.actions.every((action) => action.fromArmyId === 2), 'oba iz mirnodopske vojske');
});

test('general bez nadmoci drzi liniju umjesto da ostavi front prazan', () => {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : 2);
  }
  const units = [
    {
      id: 1, armyId: 10, stateId: 1, parentId: null, unitType: 'infantry', cell: cellOf(18, 20),
      strength: 40, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false
    },
    {
      id: 50, armyId: 20, stateId: 2, parentId: null, unitType: 'infantry', cell: cellOf(21, 20),
      strength: 400, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false
    }
  ];
  const world = {
    armyId: 10, stateId: 1, grid, holderByCell,
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100, retreatKm: 3 }, baseCell: cellOf(5, 20),
    cities: [{ id: 1, stateId: 1, name: 'Grad', cell: cellOf(5, 20) }],
    airBases: [], units, armyUnits: units.filter((unit) => unit.stateId === 1),
    armyGroups: [{ id: 1, parentId: null, type: 'unit', isDefault: false }],
    battles: [], goals: [{ id: 1, kind: 'attack_state', priority: 1, params: { targetStateId: 2, maxTerritoryPercent: 30, baselineCells: 100 } }],
    cellCounts: new Map([[2, 100]]), stateNames: { 2: 'Neprijatelj' }
  };
  const plan = planMoveFight(world, {
    reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5,
    reinforceRatio: 1, airRatio: 1.2, reinforceKm: 120, allowRetreat: true, peaceBorderWatch: true
  });
  assert.ok(plan.notes.some((note) => /napad odložen/.test(note)));
  assert.ok(plan.actions.some((action) => action.payload?.type === 'move'), 'mora poslati jedinice da drže liniju');
});
