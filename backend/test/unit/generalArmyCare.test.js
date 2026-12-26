import assert from 'node:assert/strict';
import test from 'node:test';
import { planRefill, resolveForceTarget } from '../../../shared/military/index.js';
import { createHexGrid } from '../../../shared/map/hexGrid.js';

function unit(id, zone, counts) {
  return {
    id, parentId: null, type: 'unit', isDefault: false, unitType: 'infantry', personnel: 500, zone, name: `J${id}`, counts,
    capacity: { small_arms: 500, armored_vehicles: 10, artillery: 5, pvo: 2 }
  };
}

test('popuna po kategoriji: pune puske ne skrivaju prazno tesko naoruzanje (REQ-SW-499)', () => {
  const army = {
    groups: [unit(1, 'formation', { small_arms: 500 }), unit(2, 'active', { small_arms: 500 }), unit(3, 'active', { small_arms: 500, armored_vehicles: 10 })],
    reserveCounts: { armored_vehicles: 20 }
  };
  const plan = planRefill(army, { fillThresholdPercent: 90 });
  assert.deepEqual(plan.map((action) => action.groupId), [2, 1]);
  assert.match(plan[0].reason, /fali armored_vehicles/);
});

test('paritet prema susjedima: vojska konfederacije se pripisuje njenim clanicama (REQ-SW-499)', () => {
  const grid = createHexGrid(4, 1);
  const holderByCell = new Map([[0, 1], [1, 1], [2, 5], [3, 5]]);
  const world = {
    stateId: 1, ownStates: new Set([1]), grid, holderByCell, relations: { allies: {} },
    confederationOf: new Map([[5, 9]]), cellCounts: new Map([[1, 2], [5, 2], [7, 400]]), stateArmyCount: 1,
    units: [{ stateId: 1, strength: 100 }, ...Array.from({ length: 6 }, () => ({ stateId: 9, strength: 100 }))]
  };
  const target = resolveForceTarget(world);
  assert.equal(target.parityStrength, 300);
  assert.equal(target.missingUnits, 2);
});
