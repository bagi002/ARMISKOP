import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../shared/map/hexGrid.js';
import { planMoveFight } from '../../shared/military/generalMoveFightPlanner.js';

const COLS = 40;
const ROWS = 80;
const cellOf = (col, row) => row * COLS + col;

function holderAt(col, row) {
  if (col < 20) return 1;
  return row < 40 ? 2 : 3;
}

function unit(id, stateId, cell, strength, armyId = 10) {
  return { id, armyId, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

function buildWorld({ enemies = [], neighborUnits = [] } = {}) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), holderAt(col, row));
  const own = [unit(1, 1, cellOf(2, 40), 300), unit(2, 1, cellOf(2, 40), 200), unit(3, 1, cellOf(2, 40), 100)];
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { 1: enemies }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(enemies), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: cellOf(2, 40),
    cities: [{ id: 1, stateId: 1, name: 'Prijestonica', cell: cellOf(2, 40) }, { id: 2, stateId: 2, name: 'Sjever', cell: cellOf(30, 2) }],
    airBases: [], units: [...own, ...neighborUnits], armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 0 } }],
    cellCounts: new Map(), stateNames: { 2: 'Sjeverna', 3: 'Juzna' }
  };
}

const params = { reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true };

test('u miru general salje slobodne jedinice na granice sa svim susjedima', () => {
  const plan = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  const moves = plan.actions.filter((action) => action.payload.type === 'move');
  assert.equal(moves.length, 3);
  assert.ok(moves.some((action) => action.reason.includes('Sjeverna')));
  assert.ok(moves.some((action) => action.reason.includes('Juzna')));
  const north = moves.filter((action) => action.reason.includes('Sjeverna')).length;
  assert.equal(north, 2, 'jaci susjed dobija vise jedinica');
  assert.ok(plan.notes.some((note) => note.startsWith('Mir:')));
});

test('mirnodopski raspored se moze iskljuciti i ne vazi u ratu', () => {
  assert.equal(planMoveFight(buildWorld(), { ...params, peaceBorderWatch: false }).actions.length, 0);
  const war = planMoveFight(buildWorld({ enemies: [2] }), params);
  assert.ok(!war.actions.some((action) => action.reason.includes('mirnodopsko')));
});

// REQ-SW-497: granica i dodjela ne skacu kada se strane jedinice pomjere, a stigle jedinice ostaju.
test('mirnodopski raspored je stabilan iz poteza u potez', () => {
  const first = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] }), params);
  const moved = planMoveFight(buildWorld({ neighborUnits: [unit(50, 2, cellOf(38, 38), 900, 20)] }), params);
  const targets = (plan) => plan.actions.map((action) => `${action.groupId}:${action.payload.targetCell}`).sort();
  assert.deepEqual(targets(moved), targets(first));

  const world = buildWorld({ neighborUnits: [unit(50, 2, cellOf(22, 2), 900, 20)] });
  const plan = planMoveFight(world, params);
  plan.actions.forEach((action) => {
    const own = world.armyUnits.find((entry) => entry.id === action.groupId);
    own.cell = action.payload.targetCell;
    own.order = { type: 'hold', completedFrom: 'move', issuedBy: 'general', target: { cell: action.payload.targetCell } };
  });
  assert.equal(planMoveFight(world, params).actions.length, 0, 'stigle jedinice se ne pomjeraju');
});
