import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planReserveMoves } from '../../../shared/military/generalReservePlanner.js';

// REQ-SW-521: spremna snaga prema ukupnoj snazi i najjacem susjedu; konfederacija je jedan blok.
const COLS = 40;
const ROWS = 80;
const cellOf = (col, row) => row * COLS + col;
const params = { farKm: 300, keepActivePercent: 50, matchNeighborPercent: 60, activateKm: 200 };

function unit(id, stateId, cell, strength, extra = {}) {
  return {
    id, armyId: stateId === 1 ? 10 : 20, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null,
    engagedBattleId: null, zone: 'active', phase: null, formationOwnerId: null, baseBound: false, ...extra
  };
}

function reserved(id, cell, strength) {
  return unit(id, 1, cell, strength, { zone: 'formation', phase: null, formationOwnerId: id });
}

function buildWorld({ own, neighbor = [], confederation = true }) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : (row < 40 ? 2 : 3));
  }
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: {}, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set(), confederationOf: confederation ? new Map([[2, 9], [3, 9]]) : new Map(),
    units: [...own, ...neighbor], armyUnits: own, stateArmyCount: 1, stateNames: { 9: 'Konfederacija' },
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })), sectorDeficit: false
  };
}

function armyOf(world) {
  return { groups: world.armyUnits.filter((entry) => entry.zone === 'formation').map((entry) => ({ id: entry.id, name: `J${entry.id}`, formationStatus: 'reserve' })) };
}

const confederationArmy = [unit(90, 9, cellOf(30, 10), 1000)];

test('manjak spremne snage aktivira rezervni sastav najblizi granici', () => {
  const world = buildWorld({ own: [unit(1, 1, cellOf(2, 40), 100), reserved(40, cellOf(18, 40), 300), reserved(41, cellOf(2, 70), 300)], neighbor: confederationArmy });
  const plan = planReserveMoves(armyOf(world), world, params);
  assert.deepEqual(plan.actions.map((action) => `${action.kind}:${action.groupId}`), ['activate:40', 'activate:41']);
  assert.ok(plan.notes[0].includes('Konfederacija'));
});

test('vojska konfederacije se racuna i kada granicu drze clanice', () => {
  const own = [unit(1, 1, cellOf(2, 40), 100), reserved(40, cellOf(18, 40), 300), reserved(41, cellOf(2, 70), 300)];
  const plan = planReserveMoves(armyOf(buildWorld({ own, neighbor: confederationArmy, confederation: false })), buildWorld({ own, neighbor: confederationArmy, confederation: false }), params);
  assert.deepEqual(plan.actions.map((action) => action.groupId), [40], 'bez bloka cilj je samo 50% ukupne snage');
});

test('u rezervni sastav ide samo visak iznad cilja, bez prepolovljavanja svakog poteza', () => {
  const own = [unit(1, 1, cellOf(2, 10), 200), unit(2, 1, cellOf(2, 40), 200), unit(3, 1, cellOf(2, 70), 200)];
  const first = planReserveMoves(armyOf(buildWorld({ own })), buildWorld({ own }), params);
  assert.equal(first.actions.filter((action) => action.kind === 'reserve').length, 1);
  const next = own.map((entry) => (entry.id === first.actions[0].groupId ? { ...entry, zone: 'formation', phase: 'entering', formationOwnerId: entry.id } : entry));
  const world = buildWorld({ own: next });
  const second = planReserveMoves({ groups: [] }, world, params);
  assert.equal(second.actions.length, 0);
});
