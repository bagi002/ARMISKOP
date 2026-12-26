import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planArmyGoals, resolveForceRatio } from '../../../shared/military/defenseGoalPlanner.js';
import { normalizeGoalParams } from '../../../shared/military/generalGoals.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';

// Ministar odbrane: kontranapad, priprema rata i oslobadjanje najblizom vojskom (REQ-SW-407, REQ-SW-474, REQ-SW-475).
const COLS = 40;
const ROWS = 40;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);

const params = {
  enableGenerals: true, attackWhenAggressor: true, maxTerritoryPercent: 30, reserveSharePercent: 20, liberate: true,
  counterAttack: true, counterAttackPercent: 150, prepareForWar: true
};

function defenseWorld({ enemies = [], points = {}, armies, cities = [], warPlan = null, aggressor = [] }) {
  return {
    stateId: 1, grid, ownStates: new Set([1]), enemies: new Set(enemies), aggressorAgainst: new Set(aggressor),
    stateNames: new Map([[2, 'Istok'], [3, 'Zapad']]), cities, warPlan,
    armyPoints: new Map(Object.entries(points).map(([id, value]) => [Number(id), value])),
    armies
  };
}

const army = (armyId, baseCell, goals = []) => ({ armyId, name: `Vojska ${armyId}`, baseCell, goals });
const enemyCity = { id: 20, cell: cellOf(35, 20), holderStateId: 2, officialStateId: 2 };

test('branilac sa nadmoci 150% kontranapada umjesto odbrane granice', () => {
  const world = defenseWorld({ enemies: [2], points: { 1: 300, 2: 100 }, armies: [army(10, cellOf(5, 20))], cities: [enemyCity] });
  assert.equal(resolveForceRatio(world), 3);
  const goals = planArmyGoals(world, params).actions[0].goals;
  assert.equal(goals[0].kind, 'attack_state');
  assert.equal(goals[0].params.targetStateId, 2);
});

test('branilac bez dovoljne nadmoci brani granicu; zapoceti kontranapad traje dok je jednako jak', () => {
  const weak = defenseWorld({ enemies: [2], points: { 1: 120, 2: 100 }, armies: [army(10, cellOf(5, 20))], cities: [enemyCity] });
  assert.equal(planArmyGoals(weak, params).actions[0].goals[0].kind, 'defend_border');
  const attacking = army(10, cellOf(5, 20), [
    { kind: 'attack_state', setBy: 'minister', params: { targetStateId: 2, maxTerritoryPercent: 30 } },
    { kind: 'defend_state', setBy: 'minister', params: { reserveSharePercent: 20 } }
  ]);
  const keep = defenseWorld({ enemies: [2], points: { 1: 120, 2: 100 }, armies: [attacking], cities: [enemyCity] });
  assert.equal(planArmyGoals(keep, params).actions.length, 0);
  assert.equal(planArmyGoals(keep, { ...params, counterAttack: false }).actions[0].goals[0].kind, 'defend_border');
});

test('rat u pripremi daje najblizoj vojsci cilj pripreme napada', () => {
  const far = army(10, cellOf(2, 20));
  const near = army(11, cellOf(30, 20));
  const world = defenseWorld({ armies: [far, near], cities: [enemyCity], warPlan: { targetId: 2, readyTurn: 9 } });
  const actions = planArmyGoals(world, params).actions;
  const nearGoals = actions.find((action) => action.armyId === 11).goals;
  assert.deepEqual(nearGoals[0], { kind: 'prepare_attack', params: { targetStateId: 2 } });
  assert.ok(!actions.find((action) => action.armyId === 10)?.goals.some((goal) => goal.kind === 'prepare_attack'));
  const off = planArmyGoals(world, { ...params, prepareForWar: false }).actions;
  assert.ok(!off.some((action) => action.goals.some((goal) => goal.kind === 'prepare_attack')));
});

test('oslobadjanje dobija vojska najbliza okupiranom gradu', () => {
  const occupied = { id: 5, cell: cellOf(30, 30), holderStateId: 2, officialStateId: 1 };
  const world = defenseWorld({ armies: [army(10, cellOf(2, 2)), army(11, cellOf(28, 30))], cities: [occupied] });
  const actions = planArmyGoals(world, params).actions;
  assert.ok(actions.find((action) => action.armyId === 11).goals.some((goal) => goal.kind === 'liberate'));
  assert.ok(!actions.find((action) => action.armyId === 10).goals.some((goal) => goal.kind === 'liberate'));
});

test('oslobadjanje ide ispred napada na neprijatelja (REQ-SW-550)', () => {
  const occupied = { id: 5, cell: cellOf(30, 30), holderStateId: 2, officialStateId: 1 };
  const world = defenseWorld({
    enemies: [2], points: { 1: 300, 2: 100 }, aggressor: [2],
    armies: [army(10, cellOf(28, 30))], cities: [occupied, enemyCity]
  });
  const goals = planArmyGoals(world, params).actions[0].goals.map((goal) => goal.kind);
  assert.ok(goals.includes('liberate') && goals.includes('attack_state'));
  assert.ok(goals.indexOf('liberate') < goals.indexOf('attack_state'));
});

test('cilj pripreme napada trazi drzavu', () => {
  assert.ok(normalizeGoalParams('prepare_attack', {}).error);
  assert.deepEqual(normalizeGoalParams('prepare_attack', { targetStateId: 2 }).params, { targetStateId: 2 });
});

function unit(id, stateId, cell, strength) {
  return { id, armyId: stateId === 1 ? 10 : 20, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

test('priprema rata pojacava granicni garnizon uz garnizon u unutrasnjosti', () => {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : 2);
  const own = [unit(1, 1, cellOf(2, 20), 300), unit(2, 1, cellOf(2, 22), 300), unit(3, 1, cellOf(2, 24), 300)];
  const world = {
    armyId: 10, stateId: 1, grid, holderByCell,
    relations: { enemies: {}, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(2, 20),
    cities: [
      { id: 1, stateId: 1, name: 'Prijestonica', cell: cellOf(2, 20) },
      { id: 2, stateId: 1, name: 'Granicni grad', cell: cellOf(18, 20) }
    ],
    airBases: [], units: [...own, unit(50, 2, cellOf(25, 20), 200)], armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], cellCounts: new Map(), stateNames: { 2: 'Istok' },
    goals: [{ id: 1, kind: 'prepare_attack', priority: 1, params: { targetStateId: 2 } }]
  };
  const plan = planMoveFight(world, { reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true });
  const garrisons = plan.actions.filter(({ payload }) => payload.type === 'garrison');
  assert.deepEqual(garrisons.map(({ payload }) => payload.targetCityId).sort(), [1, 2, 2]);
  assert.ok(plan.notes.some((note) => note.includes('Istok (priprema napada)')));
  assert.ok(!plan.actions.some((action) => action.payload.type === 'attack'));
});
