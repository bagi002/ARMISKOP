import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPeriod, formatPercent, topIds } from '../../../frontend/src/utils/statisticsOverviewUi.js';

function state(id, name, values, isConfederation = false) {
  return { id, name, color: '#fff', isConfederation, series: values.map((value, index) => ({ turnNumber: index + 1, armyPoints: value })) };
}

const states = [state(1, 'A', [100, 110]), state(2, 'B', [300, 290]), state(3, 'C', [50, 100]), state(9, 'Konf', [400, 400], true)];

test('najjace drzave za pocetni izbor grafikona; konfederacija ulazi', () => {
  assert.deepEqual(topIds(states, (point) => point.armyPoints, 2), [9, 2]);
  assert.equal(formatPercent(0.1234), '+12.3%');
  assert.equal(formatPercent(null), '');
});

test('period zadrzava samo poslednje poteze i serije iz njih', () => {
  const record = { turns: Array.from({ length: 10 }, (_, index) => ({ turnNumber: index + 1 })), states: [state(1, 'A', Array(10).fill(1))], armies: [] };
  const view = applyPeriod(record, '6');
  assert.equal(view.turns.length, 6);
  assert.equal(view.states[0].series.length, 6);
  assert.equal(applyPeriod(record, 'all').turns.length, 10);
});
