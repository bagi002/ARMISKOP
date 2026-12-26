import assert from 'node:assert/strict';
import test from 'node:test';
import { attachGroupStaffing } from '../../src/models/armyGroupStaffingModel.js';

function node(id, type, parentId, personnel = 0, unitType = null) {
  return {
    id, type, parentGroupId: parentId, personnel, unitType, isReserve: false,
    childGroupIds: [], smallArmsCount: 0
  };
}

test('collectUnits sabira podjedinice i kada je roditelj pogresno tipa unit (REQ-SW-541)', () => {
  const parent = node(1, 'unit', null, 225, 'motorized');
  const childA = node(2, 'unit', 1, 100, 'infantry');
  const childB = node(3, 'unit', 1, 200, 'mechanized');
  parent.childGroupIds = [2, 3];
  const byId = new Map([[1, parent], [2, childA], [3, childB]]);
  attachGroupStaffing(byId);
  assert.equal(parent.totalPersonnel, 525);
  assert.equal(childA.totalPersonnel, 100);
});
