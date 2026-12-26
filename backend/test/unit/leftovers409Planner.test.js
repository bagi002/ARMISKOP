import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import { planMoveFight } from '../../../shared/military/generalMoveFightPlanner.js';

// Issue #409 (REQ-SW-903): ustanici bez zadatka ne nastavljaju stari daleki nalog generala.
const COLS = 50;
const ROWS = 20;
const cellOf = (col, row) => row * COLS + col;
const grid = createHexGrid(COLS, ROWS);
const params = { reserveSharePercent: 20, defenseFactor: 1.2, attackSuperiority: 1.5, peaceBorderWatch: true, reinforceKm: 100, reinforceRatio: 1.2, airRatio: 1 };
const stale = { type: 'move', issuedBy: 'general', target: { cell: cellOf(45, 10) } };

// Ustanicka drzava 1 drzi kolone < 10, neutralni pojas do 30, neprijatelj 2 dalje (gradovi > 150 km).
function holders() {
  const map = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) map.set(cellOf(col, row), col < 10 ? 1 : (col < 30 ? 3 : 2));
  }
  return map;
}

function unit(id, cell, order) {
  return { id, armyId: 10, stateId: 1, parentId: null, unitType: 'infantry', cell, strength: 100, order, engagedBattleId: null, zone: 'active', phase: null, baseBound: false };
}

function insurgentWorld(units, ownCities) {
  return {
    armyId: 10, stateId: 1, grid, holderByCell: holders(),
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true, relationOf: () => 0,
    rules: { airBaseRadiusKm: 100, retreatKm: 30 }, baseCell: null,
    insurgency: { kinShareByCity: new Map() },
    cities: [...ownCities, { id: 20, stateId: 2, name: 'Daleki', cell: cellOf(40, 10), population: 50000 }],
    airBases: [], units, armyUnits: units,
    armyGroups: units.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [], goals: [], cellCounts: new Map(), stateNames: { 2: 'Matica' }
  };
}

test('ustanici bez svog grada: blok sa starim nalogom staje (REQ-SW-903, Issue #409)', () => {
  const units = [unit(1, cellOf(3, 10), stale), unit(2, cellOf(15, 10), stale), unit(3, cellOf(4, 4), { type: 'move', issuedBy: 'player', target: { cell: cellOf(45, 10) } })];
  const plan = planMoveFight(insurgentWorld(units, []), params);
  const byUnit = new Map(plan.actions.map((action) => [action.unitIds[0], action]));
  assert.equal(byUnit.get(1)?.payload.type, 'hold', JSON.stringify(plan.actions));
  assert.equal(byUnit.get(2)?.payload.type, 'hold', 'van svoje teritorije, bez svog grada: staje');
  assert.equal(byUnit.has(3), false, 'nalog igraca ostaje');
});

test('ustanici: zadrzan isti garnizon nije "bez zadatka", visak dobija pojacanje (Issue #409)', () => {
  const own = [{ id: 1, stateId: 1, name: 'Knin', cell: cellOf(4, 10), population: 20000 }];
  const kept = { type: 'garrison', issuedBy: 'general', target: { cityId: 1 } };
  const units = [unit(1, cellOf(4, 10), kept), unit(2, cellOf(15, 10), stale)];
  const plan = planMoveFight(insurgentWorld(units, own), params);
  const byUnit = new Map(plan.actions.map((action) => [action.unitIds[0], action]));
  assert.equal(byUnit.has(1), false, JSON.stringify(plan.actions));
  assert.equal(byUnit.get(2)?.payload.type, 'garrison');
});
