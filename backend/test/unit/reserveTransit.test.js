import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/index.js';
import {
  RESERVE_ORDER_TYPES,
  isHiddenReserveTransit,
  isReserveTransitAway,
  resolveReserveDisplayCell,
  resolveReserveSpeedFactor
} from '../../../shared/movement/index.js';
import { runMovementTurn } from '../../src/models/movementTurnModel.js';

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
const garrison = (target, originCell = null) => ({
  type: 'garrison',
  unitTarget: target,
  path: null,
  formationId: null,
  target: { cell: target },
  reserveMove: true,
  ...(originCell === null ? {} : { originCell })
});
const unit = (id, cell, extra = {}) => ({
  id, stateId: 1, unitType: 'infantry', cell, progress: 0, order: garrison(cell + 18, cell), engaged: false, canCapture: false, ...extra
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

test('na putu se prikazuje u polazistu; na cilju i pri aktivaciji na stvarnoj celiji', () => {
  const order = garrison(30, 12);
  const reserve = { zone: 'formation', phase: null };
  assert.equal(isReserveTransitAway(reserve, order, 20), true);
  assert.equal(isHiddenReserveTransit(reserve, order, 20), true);
  assert.equal(resolveReserveDisplayCell(reserve, order, 20), 12, 'prikaz u gradu/celiji polaska');
  assert.equal(resolveReserveDisplayCell(reserve, { ...order, path: [30] }, 30), 30, 'stigla u grad');
  assert.equal(resolveReserveDisplayCell({ zone: 'formation', phase: 'leaving' }, order, 20), 20, 'aktivacija');
  assert.equal(resolveReserveDisplayCell({ zone: 'active', phase: null }, order, 20), 20);
  assert.equal(resolveReserveDisplayCell(reserve, null, 20), 20);
  assert.equal(resolveReserveDisplayCell(reserve, { type: 'hold', unitTarget: null }, 20), 20);
  assert.equal(resolveReserveDisplayCell(reserve, garrison(30), 20), 20, 'bez originCell ostaje stvarna celija');
});
