import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../shared/map/index.js';
import {
  RESERVE_ORDER_TYPES, isHiddenReserveTransit, resolveReserveSpeedFactor
} from '../../shared/movement/index.js';
import { runMovementTurn } from '../src/models/movementTurnModel.js';

// Premjestanje rezervnog sastava (REQ-SW-501).
const grid = createHexGrid(40, 3);
const relations = { enemies: {}, allies: {}, ownStates: { 1: [1] } };
const context = () => ({
  grid,
  holderByCell: new Map(Array.from({ length: grid.size }, (_, cell) => [cell, 1])),
  relations,
  captureStateOf: (stateId) => stateId,
  cityCells: new Set(),
  cityCellsByState: new Map(),
  anchorCellByState: new Map([[1, 40]])
});
const garrison = (target) => ({ type: 'garrison', unitTarget: target, path: null, formationId: null, target: { cell: target }, reserveMove: true });
const unit = (id, cell, extra = {}) => ({
  id, stateId: 1, unitType: 'infantry', cell, progress: 0, order: garrison(cell + 18), engaged: false, canCapture: false, ...extra
});

test('rezervni sastav ide duplo sporije od aktivne jedinice', () => {
  const units = [unit(1, 0), unit(2, 80, { speedFactor: 0.5 })];
  runMovementTurn(units, context());
  assert.equal(units[0].cell - 0, 6);
  assert.equal(units[1].cell - 80, 3);
});

test('brzina: faktor 0,5 samo za zonu rezervnog sastava', () => {
  assert.equal(resolveReserveSpeedFactor({ zone: 'formation', phase: null }), 0.5);
  assert.equal(resolveReserveSpeedFactor({ zone: 'formation', phase: 'leaving' }), 0.5);
  assert.equal(resolveReserveSpeedFactor({ zone: 'active', phase: null }), 1);
  assert.deepEqual([...RESERVE_ORDER_TYPES], ['garrison', 'rebase']);
});

test('na putu se ne vidi; vidi se po dolasku ili kad krene u aktivni sastav', () => {
  const order = garrison(30);
  const reserve = { zone: 'formation', phase: null };
  assert.equal(isHiddenReserveTransit(reserve, order, 12), true);
  assert.equal(isHiddenReserveTransit({ zone: 'formation', phase: 'entering' }, order, 12), true);
  assert.equal(isHiddenReserveTransit(reserve, { ...order, path: [30] }, 30), false, 'stigla u grad');
  assert.equal(isHiddenReserveTransit({ zone: 'formation', phase: 'leaving' }, order, 12), false, 'aktivacija');
  assert.equal(isHiddenReserveTransit({ zone: 'active', phase: null }, order, 12), false);
  assert.equal(isHiddenReserveTransit(reserve, null, 12), false);
  assert.equal(isHiddenReserveTransit(reserve, { type: 'hold', unitTarget: null }, 12), false);
});
