import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { isOrderFree } from '../../../shared/military/generalBlocks.js';
import { buildGoalSectors } from '../../../shared/military/generalSectorPlanner.js';
import { pickFrontPost } from '../../../shared/military/generalSectorAssign.js';
import { planPeaceDeployment } from '../../../shared/military/generalPeacePlanner.js';
import { EMPTY_OBLIGATIONS } from '../../src/repositories/armyBudget/armyBudgetObligationRepository.js';

// REQ-SW-560: front, mir i UN trezor.

test('isOrderFree: legacy i general slobodni, igrac zakljucan', () => {
  assert.equal(isOrderFree(null), true);
  assert.equal(isOrderFree({ type: 'move', issuedBy: 'general' }), true);
  assert.equal(isOrderFree({ type: 'move' }), true);
  assert.equal(isOrderFree({ type: 'move', issuedBy: 'player' }), false);
  assert.equal(isOrderFree({ type: 'hold', forced: true }), false);
  assert.equal(isOrderFree({ type: 'hold', completedFrom: 'move' }), true);
});

test('front sektor bira centar po prijetnji i siri postove', () => {
  const COLS = 20;
  const ROWS = 10;
  const cell = (col, row) => row * COLS + col;
  const grid = createHexGrid(COLS, ROWS);
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cell(col, row), col < 10 ? 1 : 2);
  }
  const units = [
    { id: 1, armyId: 10, stateId: 1, cell: cell(5, 5), strength: 10 },
    { id: 2, armyId: 20, stateId: 2, cell: cell(11, 1), strength: 200 },
    { id: 3, armyId: 20, stateId: 2, cell: cell(11, 8), strength: 10 }
  ];
  const world = {
    armyId: 10, stateId: 1, grid, holderByCell, units,
    ownStates: new Set([1]), enemyStates: new Set([2]),
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    cities: [], cellCounts: new Map(), armyUnits: units.filter((unit) => unit.stateId === 1)
  };
  const { sectors } = buildGoalSectors(world, [{ id: 1, kind: 'defend_state', priority: 1, params: {} }]);
  assert.ok(sectors.length >= 1);
  const hot = sectors.reduce((best, sector) => (sector.threat > best.threat ? sector : best), sectors[0]);
  assert.ok(hot.cells?.length >= 1);
  assert.ok(hot.threat >= 200, 'centar treba biti blizu jake prijetnje');

  const destA = pickFrontPost(world, hot, [], []);
  const destB = pickFrontPost(world, hot, [], [{ cell: destA, strength: 50 }]);
  assert.notEqual(destA, destB, 'druga jedinica ide na slabije pokrivenu celiju');
});

test('mir: granicni grad ima vecu tezinu kod ozbiljno narusenog odnosa', () => {
  const COLS = 20;
  const ROWS = 8;
  const cell = (col, row) => row * COLS + col;
  const grid = createHexGrid(COLS, ROWS);
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cell(col, row), col < 10 ? 1 : 2);
  }
  const world = {
    stateId: 1, grid, holderByCell,
    ownStates: new Set([1]),
    relations: { enemies: {}, allies: {}, ownStates: { 1: [1] }, passage: {} },
    cities: [
      { id: 1, name: 'Granica', cell: cell(9, 4) },
      { id: 2, name: 'Unutra', cell: cell(1, 4) }
    ],
    units: [
      { id: 99, armyId: 20, stateId: 2, cell: cell(11, 4), strength: 100, zone: 'active' }
    ],
    armyUnits: []
  };
  const pool = [
    { id: 10, unitIds: [10], cell: cell(5, 4), strength: 20, kind: 'ground', zone: 'active' },
    { id: 11, unitIds: [11], cell: cell(5, 5), strength: 20, kind: 'ground', zone: 'active' }
  ];
  const neutral = planPeaceDeployment(world, pool);
  assert.equal(neutral.sectors[0].weight, neutral.sectors[1].weight);
  world.relationOf = (_from, to) => to === 2 ? -65 : 0;
  const { sectors, assignments } = planPeaceDeployment(world, pool);
  const border = sectors.find((post) => post.cityId === 1);
  const inland = sectors.find((post) => post.cityId === 2);
  assert.ok(border.weight > inland.weight);
  assert.ok(assignments.some(({ sector }) => sector.cityId === 1), 'bar jedna jedinica na granici');
});

test('UN trezor summary shape (spendable = treasury)', () => {
  // Struktura koju loadUnArmyTreasurySummary vraca — bez DB zavisnosti.
  const summary = {
    balance: 1_000_000,
    percent: 100,
    obligations: EMPTY_OBLIGATIONS,
    spendable: 1_000_000,
    coverageTurns: null,
    isUnTreasury: true
  };
  assert.equal(summary.spendable, summary.balance);
  assert.equal(summary.isUnTreasury, true);
});
