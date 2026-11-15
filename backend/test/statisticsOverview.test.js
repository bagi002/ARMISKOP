import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPeriod, buildLeaders, buildOverviewRows, formatPercent, sortOverviewRows, topIds
} from '../../frontend/src/utils/statisticsOverviewUi.js';

const metric = { key: 'armyPoints', label: 'Poeni', format: (value) => String(value) };

function state(id, name, values, isConfederation = false) {
  return { id, name, color: '#fff', isConfederation, series: values.map((value, index) => ({ turnNumber: index + 1, armyPoints: value })) };
}

const states = [state(1, 'A', [100, 110]), state(2, 'B', [300, 290]), state(3, 'C', [50, 100]), state(9, 'Konf', [400, 400], true)];

test('pregled: rang, promjena i lider bez konfederacija (REQ-SW-500)', () => {
  const rows = buildOverviewRows(states, [metric]);
  assert.equal(rows.length, 3);
  const byId = Object.fromEntries(rows.map((row) => [row.id, row.values.armyPoints]));
  assert.deepEqual([byId[2].rank, byId[1].rank, byId[3].rank], [1, 2, 3]);
  assert.equal(byId[3].changePct, 1);
  const [{ leader, mover }] = buildLeaders(rows, [metric]);
  assert.equal(leader.id, 2);
  assert.equal(mover.id, 3);
  assert.equal(buildOverviewRows(states, [metric], { includeConfederations: true }).length, 4);
});

test('pregled: sortiranje, top drzave i procenat', () => {
  const rows = buildOverviewRows(states, [metric]);
  assert.deepEqual(sortOverviewRows(rows, 'armyPoints', 'asc').map((row) => row.id), [3, 1, 2]);
  assert.deepEqual(sortOverviewRows(rows, 'name', 'asc').map((row) => row.label), ['A', 'B', 'C']);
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
