import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/index.js';
import {
  buildIllegalStayReturnOrder,
  createCellAccess,
  needsIllegalStayReturn,
  resolveIllegalStayReturnPlan
} from '../../../shared/movement/index.js';

const grid = createHexGrid(40, 3);
const holderByCell = new Map(Array.from({ length: grid.size }, (_, cell) => [cell, cell % 40 < 20 ? 1 : 2]));
const peace = { enemies: {}, allies: {}, ownStates: { 1: [1], 2: [2] }, passage: {} };
const isAllowed = createCellAccess(holderByCell, peace, 1);

test('plan sa granice ide preko dozvoljenih celija bez proboja', () => {
  const plan = resolveIllegalStayReturnPlan({ grid, holderByCell, isAllowed, startCell: 20 });
  assert.ok(plan);
  assert.equal(plan.breakout, false);
  assert.equal(holderByCell.get(plan.cell), 1);
  assert.equal(plan.path[0], 20);
  assert.ok(plan.path.every((cell, index) => index === 0 || isAllowed(cell)));
});

test('plan iz unutrasnjosti tudje teritorije je proboj do najblize svoje', () => {
  const plan = resolveIllegalStayReturnPlan({ grid, holderByCell, isAllowed, startCell: 35 });
  assert.ok(plan);
  assert.equal(plan.breakout, true);
  assert.equal(holderByCell.get(plan.cell), 1);
  assert.ok(plan.path.includes(35));
  assert.ok(plan.path.some((cell) => !isAllowed(cell) && cell !== 35) || plan.path.length > 2);
});

test('na svojoj teritoriji nema plana ni potrebe za povratkom', () => {
  assert.equal(resolveIllegalStayReturnPlan({ grid, holderByCell, isAllowed, startCell: 5 }), null);
  assert.equal(needsIllegalStayReturn({ cell: 5, unitType: 'infantry', engaged: false, order: null }, isAllowed), false);
});

test('vec kretanje ka dozvoljenoj celiji se ne pregazi; avijacija i bitka se preskacu', () => {
  assert.equal(needsIllegalStayReturn({
    cell: 30, unitType: 'infantry', engaged: false,
    order: { type: 'move', unitTarget: 10 }
  }, isAllowed), false);
  assert.equal(needsIllegalStayReturn({ cell: 30, unitType: 'aviation', engaged: false, order: null }, isAllowed), false);
  assert.equal(needsIllegalStayReturn({ cell: 30, unitType: 'infantry', engaged: true, order: null }, isAllowed), false);
});

test('buildIllegalStayReturnOrder oznacava prinudni sistemski povratak', () => {
  const order = buildIllegalStayReturnOrder({ cell: 19, path: [30, 25, 19], breakout: true });
  assert.equal(order.type, 'retreat');
  assert.equal(order.forced, true);
  assert.equal(order.illegalStayReturn, true);
  assert.equal(order.breakout, true);
  assert.equal(order.issuedBy, 'system');
  assert.equal(order.unitTarget, 19);
});
