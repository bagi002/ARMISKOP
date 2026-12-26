import assert from 'node:assert/strict';
import test from 'node:test';
import { createHexGrid } from '../../../shared/map/index.js';
import { findHexPath, resolveArrivalTurns } from '../../../shared/movement/index.js';
import { runMovementTurn } from '../../src/models/movementTurnModel.js';

// Traka 40 x 3 celije: lijeva polovina drzava 1, desna drzava 2.
const grid = createHexGrid(40, 3);
function freshHolders() {
  return new Map(Array.from({ length: grid.size }, (_, cell) => [cell, cell % 40 < 20 ? 1 : 2]));
}
const peace = { enemies: {}, allies: {}, ownStates: { 1: [1], 2: [2] } };
const war = { enemies: { 1: [2], 2: [1] }, allies: {}, ownStates: { 1: [1], 2: [2] } };
const context = (relations, holderByCell = freshHolders()) => ({
  grid, holderByCell, relations, captureStateOf: (stateId) => stateId, cityCells: new Set(), cityCellsByState: new Map(), anchorCellByState: new Map([[1, 40], [2, 79]])
});
const unit = (id, cell, order, extra = {}) => ({ id, stateId: 1, unitType: 'infantry', cell, progress: 0, order, engaged: false, canCapture: true, ...extra });
const moveOrder = (target, formationId = null) => ({ type: 'move', unitTarget: target, path: null, formationId, target: { cell: target } });

test('formacija ide brzinom najsporije jedinice, samostalna svojom brzinom', () => {
  const units = [
    unit(1, 40, moveOrder(58, 7), { unitType: 'motorized' }),
    unit(2, 0, moveOrder(18, 7), { unitType: 'infantry' }),
    unit(3, 80, moveOrder(98), { unitType: 'motorized' })
  ];
  runMovementTurn(units, context(peace));
  assert.deepEqual(units.map((entry) => entry.cell), [46, 6, 92]);
});

test('jedinica u bici stoji, a povlacenje se krece; patrola se okrece na kraju', () => {
  const units = [
    unit(1, 40, moveOrder(50), { engaged: true }),
    unit(2, 0, { ...moveOrder(10), type: 'retreat' }, { engaged: true }),
    unit(3, 80, { type: 'patrol', target: { cells: [85, 80] }, unitTarget: 85, patrolIndex: 0, path: null, formationId: null })
  ];
  runMovementTurn(units, context(peace));
  assert.equal(units[0].cell, 40);
  assert.equal(units[1].cell, 6);
  assert.equal(units[2].order.patrolIndex, 1);
});

test('u ratu jedinica zauzima prsten oko sebe, a bici se pridruzuje ulaskom u njen radijus', () => {
  const holders = freshHolders();
  const battles = [{ key: 'b:5', warId: 2, centerCell: 63, attackerStates: new Set([1]), defenderStates: new Set([2]) }];
  const units = [unit(1, 59, { type: 'join_battle', target: { battleId: 5, warId: 2, cell: 62 }, unitTarget: 62, path: null, formationId: null },
    { canFight: true })];
  const { changes, joins } = runMovementTurn(units, { ...context(war, holders), battles });
  assert.equal(units[0].cell, 60, 'staje cim udje u radijus bitke (30 km = 3 celije)');
  assert.deepEqual(joins, [{ unitId: 1, battleKey: 'b:5', role: 'attacker' }]);
  assert.ok(changes.some((change) => change.cell === 61 && change.to === 1));
  assert.equal(holders.get(61), 1);
});

test('napad na jedinicu prati njenu celiju; putanja i potezi dolaska', () => {
  const units = [unit(1, 15, { type: 'attack', target: { groupId: 9 }, unitTarget: 30, path: null, formationId: null }), { ...unit(9, 25, null), stateId: 2 }];
  runMovementTurn(units, context(war));
  assert.equal(units[0].order.unitTarget, 25);
  const path = findHexPath(grid, 0, 19, () => true);
  assert.deepEqual(resolveArrivalTurns(path.length, 6).map((mark) => mark.turn), [1, 2, 3, 4]);
});

// REQ-SW-568: posle mira jedinica na tudjoj teritoriji bez prolaza sama ide kuci.
test('u miru jedinica na zabranjenoj teritoriji automatski krece ka svojoj', () => {
  const holders = freshHolders();
  const units = [unit(1, 30, null)];
  assert.equal(holders.get(30), 2);
  runMovementTurn(units, context(peace, holders));
  assert.ok(units[0].order?.illegalStayReturn, 'dobija prinudni povratak');
  assert.equal(units[0].order.forced, true);
  assert.ok(units[0].cell < 30, 'pomjera se ka lijevoj (svojoj) polovini');
  assert.equal(units[0].order.unitTarget, 19);
});

test('u ratu jedinica na neprijateljskoj teritoriji ne dobija auto-povratak', () => {
  const holders = freshHolders();
  const units = [unit(1, 30, null)];
  runMovementTurn(units, context(war, holders));
  assert.equal(units[0].cell, 30);
  assert.equal(units[0].order, null);
});

test('sa pravom prolaza jedinica smije ostati na tudjoj teritoriji', () => {
  const holders = freshHolders();
  const withPassage = { ...peace, passage: { 1: [2] } };
  const units = [unit(1, 30, null)];
  runMovementTurn(units, context(withPassage, holders));
  assert.equal(units[0].cell, 30);
  assert.equal(units[0].order, null);
});
