import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { assignMobilizationCities } from '../../../shared/military/generalMobilizationCity.js';
import { isMobilizationCity } from '../../../shared/movement/mobilizationCityPolicy.js';

// Issue #427: grad mobilizacije AI generala (REQ-SW-943).
const COLS = 40;
const ROWS = 80;
const cellOf = (col, row) => row * COLS + col;
const CAPITAL = cellOf(2, 40);
const FRONT = cellOf(14, 10);
const SOUTH = cellOf(14, 70);

function unit(id, stateId, cell, strength, extra = {}) {
  return { id, armyId: stateId * 10, stateId, parentId: null, unitType: 'infantry', cell, strength, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false, ...extra };
}

function buildWorld({ atWar = false, own = [], enemies = [], ...extra } = {}) {
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : 2);
  const city = (id, name, cell, stateId = 1, isCapital = false) => ({ id, name, cell, stateId, officialStateId: stateId, isCapital, population: 100 - id });
  return {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell, ownStates: new Set([1]), enemyStates: new Set(atWar ? [2] : []),
    relations: { enemies: atWar ? { 1: [2] } : {}, allies: {}, ownStates: { 1: [1] }, passage: {} }, relationOf: () => 0, isAllowed: () => true,
    baseCell: CAPITAL, airBases: [], battles: [], cellCounts: new Map(), stateNames: {}, peaceGarrisons: true,
    cities: [city(1, 'Prijestonica', CAPITAL, 1, true), city(2, 'Sjeverni', FRONT), city(3, 'Juzni', SOUTH), city(4, 'Strani', cellOf(35, 10), 2)],
    units: [...own, ...enemies], armyUnits: own, armyGroups: [], goals: [{ id: 1, kind: 'defend_state', priority: 1, params: {} }], ...extra
  };
}

const newUnit = (unitType = 'infantry') => ({ kind: 'newUnit', unitType, personnel: 500, reason: 'Nova' });
const cells = (world, ...actions) => assignMobilizationCities(world, actions).map((action) => action.mapCell ?? null);

test('rat: jedinica ide u bezbjedan grad najblizi ugrozenom sektoru', () => {
  const world = buildWorld({ atWar: true, enemies: [unit(90, 2, cellOf(24, 10), 500)] });
  const [action] = assignMobilizationCities(world, [newUnit()]);
  assert.equal(action.mapCell, FRONT);
  assert.match(action.reason, /mobilizacija: Sjeverni \(Front\)/);
});

test('rat: grad sa neprijateljem u blizini se preskace; avijacija ostaje u podrazumijevanom gradu', () => {
  const world = buildWorld({ atWar: true, enemies: [unit(90, 2, FRONT + 1, 500)] });
  assert.ok(!cells(world, newUnit()).includes(FRONT));
  assert.deepEqual(cells(buildWorld({ atWar: true, enemies: [unit(90, 2, cellOf(24, 10), 500)] }), newUnit('aviation')), [null]);
});

test('rat: ugrozen glavni grad ustupa mjesto najblizem bezbjednom; svi ugrozeni ostaju na podrazumijevanom', () => {
  const near = [unit(90, 2, CAPITAL + 1, 500)];
  assert.notEqual(cells(buildWorld({ atWar: true, enemies: near }), newUnit('aviation'))[0], null);
  const everywhere = [...near, unit(91, 2, FRONT + 1, 500), unit(92, 2, SOUTH + 1, 500)];
  assert.deepEqual(cells(buildWorld({ atWar: true, enemies: everywhere }), newUnit()), [null]);
});

test('mir: jedinica ide u najslabije popunjen okrug, a bez razloga u glavni grad', () => {
  const own = Array.from({ length: 6 }, (_, index) => unit(index + 1, 1, CAPITAL, 100));
  const [cell] = cells(buildWorld({ own }), newUnit());
  assert.ok([FRONT, SOUTH].includes(cell));
  assert.deepEqual(cells(buildWorld({ own: [] }), newUnit()), [null]);
  assert.deepEqual(cells(buildWorld({ own, peaceGarrisons: false }), newUnit()), [null]);
  assert.deepEqual(cells(buildWorld({ own }), newUnit('air_defense')), [null]);
});

test('okupirani gradovi i posebne vojske: UN, gerila i ustanici zadrzavaju svoja pravila', () => {
  const enemies = [unit(90, 2, cellOf(24, 10), 500)];
  const occupied = buildWorld({ atWar: true, enemies });
  occupied.cities[1].officialStateId = 2;
  assert.ok(!cells(occupied, newUnit()).includes(FRONT));
  for (const extra of [{ isUn: true }, { guerrilla: {} }, { insurgency: {} }]) {
    assert.deepEqual(cells(buildWorld({ atWar: true, enemies, ...extra }), newUnit()), [null]);
  }
  assert.deepEqual(assignMobilizationCities(null, [newUnit()]), [newUnit()]);
});

test('konfederacija: grad clanice koji drzi clanica ili sama KF je dozvoljen, pod drugom clanicom nije', () => {
  const check = (official, holder) => isMobilizationCity({ cell: 5, officialStateId: official }, { stateId: 9, ownStateIds: [9, 1, 2], holderByCell: new Map([[5, holder]]) });
  assert.deepEqual([check(1, 1), check(1, 9), check(1, 2), check(3, 9), check(1, 3)], [true, true, false, false, false]);
});
