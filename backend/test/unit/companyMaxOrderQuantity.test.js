import test from 'node:test';
import assert from 'node:assert/strict';
import { planProductionSchedule, resolveProducibleUnits } from '../../src/companies/leadTimePolicy.js';

test('REQ-SW-224: producible units fill the whole free horizon', () => {
  assert.equal(resolveProducibleUnits([20, 20, 20, 20], 10, false, 5), 8);
});

test('REQ-SW-224: full capacity means nothing can be produced', () => {
  assert.equal(resolveProducibleUnits([0, 0, 0, 0], 10, true, 5), 0);
  assert.equal(resolveProducibleUnits([], 10, false, 5), 0);
});

test('REQ-SW-224: maximum is exactly schedulable and one more is not', () => {
  const freeTimeline = [15, 0, 35, 12];
  const max = resolveProducibleUnits(freeTimeline, 10, true, 0);
  const fits = planProductionSchedule({ freeTimeline, workPerUnit: 10, quantity: max, needsSetup: true, currentTurn: 0 });
  const over = planProductionSchedule({ freeTimeline, workPerUnit: 10, quantity: max + 1, needsSetup: true, currentTurn: 0 });
  assert.equal(fits.unscheduled, 0);
  assert.equal(over.unscheduled, 1);
});
