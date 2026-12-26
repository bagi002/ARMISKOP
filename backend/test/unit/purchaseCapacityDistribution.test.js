import assert from 'node:assert/strict';
import test from 'node:test';
import { createCapacityDistributionPlan, resolveUnitCategoryRoom } from '../../../frontend/src/utils/armyHoldingDistributionUi.js';

const unit = (id, tankRoom) => ({ id, capacity: [{ category: 'tanks', missing: tankRoom }, { category: 'small_arms', missing: 100 }] });

test('kupovina za holding: tenkovi idu samo u jedinice sa mjestom, visak u Rezervu', () => {
  const units = [unit(1, 0), unit(2, 10), unit(3, 4), unit(4, 0)];
  const { plan, overflow } = createCapacityDistributionPlan(20, units, 'tanks');
  assert.deepEqual(plan.map((item) => [item.group.id, item.quantity]), [[1, 0], [2, 10], [3, 4], [4, 0]]);
  assert.equal(overflow, 6);
  const small = createCapacityDistributionPlan(9, units, 'tanks');
  assert.equal(small.plan.reduce((sum, item) => sum + item.quantity, 0), 9);
  assert.equal(small.overflow, 0);
  assert.equal(small.plan[0].quantity, 0, 'pjesadija bez tenkovskog mjesta ne dobija tenkove');
});

test('jedinica bez formacijske tablice nema ogranicenje', () => {
  assert.equal(resolveUnitCategoryRoom({ id: 5 }, 'tanks'), Infinity);
  const { plan, overflow } = createCapacityDistributionPlan(7, [{ id: 5 }, unit(6, 0)], 'tanks');
  assert.deepEqual(plan.map((item) => item.quantity), [7, 0]);
  assert.equal(overflow, 0);
});
