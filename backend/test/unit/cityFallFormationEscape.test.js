import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/index.js';
import {
  CITY_FALL_AIR_LOSS_PERCENT,
  CITY_FALL_FORMATION_LOSS_PERCENT,
  applyPercentLoss,
  resolveNearestEscapeAirCell,
  resolveNearestEscapeCityCell
} from '../../../shared/movement/index.js';

test('gubitak pri padu grada: 50% ljudstva i naoruzanja', () => {
  assert.equal(CITY_FALL_FORMATION_LOSS_PERCENT, 50);
  assert.deepEqual(applyPercentLoss(100), { kept: 50, lost: 50 });
  assert.deepEqual(applyPercentLoss(11), { kept: 6, lost: 5 });
  assert.deepEqual(applyPercentLoss(1), { kept: 1, lost: 0 });
});

test('najblizi neokupirani grad ima prednost nad okupiranim', () => {
  const grid = createHexGrid(40, 20);
  const cities = [
    { id: 1, state_id: 1, map_cell: 10, name: 'Blizu okupiran' },
    { id: 2, state_id: 1, map_cell: 80, name: 'Dalje slobodan' },
    { id: 3, state_id: 2, map_cell: 11, name: 'Tudji' }
  ];
  const holderByCell = new Map([
    [10, 9],
    [80, 1],
    [11, 2],
    [5, 1]
  ]);
  const cell = resolveNearestEscapeCityCell({
    grid,
    fromCell: 5,
    cities,
    holderByCell,
    ownStateIds: new Set([1]),
    excludeCells: new Set([5])
  });
  assert.equal(cell, 80);
});

test('kad nema neokupiranog, bira najblizi grad koji jos drzi', () => {
  const grid = createHexGrid(40, 20);
  // holder 1 drzi grad ciji je zvanicni vlasnik 2 => okupiran za zvanicnog, ali "held" za ownStates {1}
  const cities = [
    { id: 1, state_id: 2, map_cell: 20, name: 'Drzi ga svoja strana' },
    { id: 2, state_id: 1, map_cell: 100, name: 'Izgubljen' }
  ];
  const holderByCell = new Map([
    [20, 1],
    [100, 9],
    [5, 9]
  ]);
  const cell = resolveNearestEscapeCityCell({
    grid,
    fromCell: 5,
    cities,
    holderByCell,
    ownStateIds: new Set([1]),
    excludeCells: new Set([5])
  });
  assert.equal(cell, 20);
});

test('avijacija: isti gubitak kao rezervni sastav pri padu', () => {
  assert.equal(CITY_FALL_AIR_LOSS_PERCENT, CITY_FALL_FORMATION_LOSS_PERCENT);
});

test('avijacija: kad nema grada, bira najblizu vazduhoplovnu bazu koju drzi', () => {
  const grid = createHexGrid(40, 20);
  const cities = [
    { id: 1, state_id: 1, map_cell: 5, name: 'Pao' }
  ];
  const airBases = [
    { id: 1, stateId: 1, cell: 50, name: 'Baza sjever' },
    { id: 2, stateId: 2, cell: 12, name: 'Tudja baza' }
  ];
  const holderByCell = new Map([
    [5, 9],
    [50, 1],
    [12, 2]
  ]);
  const cell = resolveNearestEscapeAirCell({
    grid,
    fromCell: 5,
    cities,
    airBases,
    holderByCell,
    ownStateIds: new Set([1]),
    excludeCells: new Set([5])
  });
  assert.equal(cell, 50);
});

test('avijacija: neokupirani grad ima prednost nad bazom', () => {
  const grid = createHexGrid(40, 20);
  const cities = [
    { id: 1, state_id: 1, map_cell: 80, name: 'Slobodan' }
  ];
  const airBases = [
    { id: 1, stateId: 1, cell: 12, name: 'Bliza baza' }
  ];
  const holderByCell = new Map([
    [5, 9],
    [80, 1],
    [12, 1]
  ]);
  const cell = resolveNearestEscapeAirCell({
    grid,
    fromCell: 5,
    cities,
    airBases,
    holderByCell,
    ownStateIds: new Set([1]),
    excludeCells: new Set([5])
  });
  assert.equal(cell, 80);
});
