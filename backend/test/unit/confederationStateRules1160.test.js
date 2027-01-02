import assert from 'node:assert/strict';
import test from 'node:test';
import { createNeighborLookup, statesOfPower, sumPowerPoints } from '../../../shared/diplomacy/index.js';
import { resolveSuperiority } from '../../../shared/government/index.js';
import { resolveForceRatio } from '../../../shared/military/defenseGoalPlanner.js';

// Konfederacija je država kao i svaka druga (REQ-SW-1520, Issue #1160).
// 9 je konfederacija sa članicama 1 i 2; 3 graniči sa 1, a 4 sa 2.
const confederationOf = new Map([[1, 9], [2, 9]]);
const borders = new Map([[1, new Set([2, 3])], [2, new Set([1, 4])], [3, new Set([1, 4])], [4, new Set([2, 3])]]);
const sorted = (values) => [...values].sort((left, right) => left - right);

test('susjed je konfederacija, ona ima svoje susjede, a članica zadržava granicu sa drugom članicom', () => {
  const neighborsOf = createNeighborLookup(borders, confederationOf);
  assert.deepEqual(sorted(neighborsOf(3)), [4, 9]);
  assert.deepEqual(sorted(neighborsOf(9)), [3, 4]);
  assert.deepEqual(sorted(neighborsOf(1)), [2, 3]);
  assert.deepEqual(statesOfPower(confederationOf, 9), [9, 1, 2]);
});

test('poslije izlaska članica je opet samostalan susjed', () => {
  const neighborsOf = createNeighborLookup(borders, new Map([[2, 9]]));
  assert.deepEqual(sorted(neighborsOf(3)), [1, 4]);
  assert.deepEqual(sorted(neighborsOf(9)), [1, 4]);
});

test('svaka vojska se broji jednom: poeni konfederacije već sadrže članice', () => {
  const points = new Map([[9, 1000], [1, 150], [2, 50], [3, 400]]);
  assert.equal(sumPowerPoints(points, [9, 1, 2], confederationOf), 1000);
  assert.equal(sumPowerPoints(points, [1, 2], confederationOf), 200, 'članice bez konfederacije u spisku');
  assert.equal(sumPowerPoints(points, [3, 3, 9], confederationOf), 1400);
  const world = { enemies: new Set([9, 1, 2]), ownStates: new Set([3]), armyPoints: points, confederationOf };
  assert.equal(resolveForceRatio(world), 0.4);
});

test('meta rata je konfederacija: snaga cijelog bloka jednom, a članice nisu njeni saveznici', () => {
  const world = { stateId: 3, ownStates: new Set([3]), allies: new Set(), enemies: new Set(), treaties: [], grid: null };
  const context = { confederationOf, membersOf: new Map([[9, [1, 2]]]), armyPoints: new Map([[9, 1000], [1, 150], [2, 50], [3, 500]]), units: [] };
  assert.deepEqual(resolveSuperiority(world, context, 9), { value: 0.5, allies: 0 });
});
