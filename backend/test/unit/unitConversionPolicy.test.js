import assert from 'node:assert/strict';
import test from 'node:test';
import { findCapacityViolations, planConversionDistribution } from '../../../shared/weapons/unitConversionPolicy.js';

// Slucaj iz prakse: 600 pjesadije u 2 x 300; PVO 3 komada ne staje (1 + 1), ostatak ide u Rezervu.
const stacks = [
  { id: 1, category: 'pvo', quantity: 1, unitPoints: 5 },
  { id: 2, category: 'pvo', quantity: 2, unitPoints: 4 },
  { id: 3, category: 'artillery', quantity: 6, unitPoints: 3 },
  { id: 5, category: 'armored_vehicles', quantity: 9, unitPoints: 3 },
  { id: 7, category: 'armored_vehicles', quantity: 3, unitPoints: 1 },
  { id: 9, category: 'small_arms', quantity: 600, unitPoints: 1 }
];
const units = [{ unitType: 'infantry', personnel: 300 }, { unitType: 'infantry', personnel: 300 }];

test('raspodjela pri pretvaranju postuje tablicu, najjace prvo, visak u Rezervu', () => {
  const { allocations, reserveByStackId } = planConversionDistribution(stacks, units);
  assert.deepEqual(findCapacityViolations(stacks, units, allocations), []);
  assert.deepEqual(reserveByStackId, { 2: 1 });
  assert.equal(allocations[0][1], 1);
  const armored = (index) => (allocations[index][5] ?? 0) + (allocations[index][7] ?? 0);
  assert.deepEqual([armored(0), armored(1)], [6, 6]);
  assert.deepEqual([allocations[0][9], allocations[1][9]], [300, 300]);
});

test('rucna raspodjela preko tablice se prijavljuje po jedinici i kategoriji', () => {
  const manual = [{ 5: 7, 9: 300 }, { 5: 2, 7: 3, 9: 300 }];
  assert.deepEqual(findCapacityViolations(stacks, units, manual), [{ unitIndex: 0, category: 'armored_vehicles', assigned: 7, maximum: 6 }]);
  // Bez pusaka nema vojnika, pa nema ni mjesta za oklopna vozila (REQ-SW-345).
  assert.deepEqual(findCapacityViolations(stacks, units, [{ 5: 1 }, {}]), [{ unitIndex: 0, category: 'armored_vehicles', assigned: 1, maximum: 0 }]);
});
