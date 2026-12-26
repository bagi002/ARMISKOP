import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveArmedSoldiers, resolveUnitCapacity } from '../../../shared/weapons/unitFormationPolicy.js';
import { planConversionDistribution } from '../../../shared/weapons/unitConversionPolicy.js';

test('vojnik je covjek sa puskom: tablica tenkova i ostalog ide po naoruzanim vojnicima', () => {
  assert.equal(resolveArmedSoldiers(600, 200), 200);
  assert.equal(resolveArmedSoldiers(600, 900), 600);
  const capacity = resolveUnitCapacity('armored', 600, 200);
  assert.equal(capacity.small_arms, 600);
  assert.equal(capacity.tanks, 20);
  assert.equal(resolveUnitCapacity('armored', 600, 0).tanks, 0);
  assert.equal(resolveUnitCapacity('armored', 600).tanks, 60);
});

test('pretvaranje: bez pusaka nova jedinica ne prima tenkove, pa idu u Rezervu', () => {
  const stacks = [{ id: 1, category: 'small_arms', quantity: 100, unitPoints: 1 }, { id: 2, category: 'tanks', quantity: 30, unitPoints: 9 }];
  const { allocations, reserveByStackId } = planConversionDistribution(stacks, [{ unitType: 'armored', personnel: 300 }, { unitType: 'armored', personnel: 300 }]);
  const tanks = (allocations[0][2] ?? 0) + (allocations[1][2] ?? 0);
  assert.equal((allocations[0][1] ?? 0) + (allocations[1][1] ?? 0), 100);
  assert.equal(tanks, 10);
  assert.equal(reserveByStackId[2], 20);
});
