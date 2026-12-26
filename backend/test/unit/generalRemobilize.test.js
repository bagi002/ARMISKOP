import assert from 'node:assert/strict';
import test from 'node:test';
import { planRecruit } from '../../../shared/military/index.js';

function depletedUnit(overrides = {}) {
  return {
    id: 1, parentId: null, type: 'unit', isDefault: false, unitType: 'infantry',
    personnel: 21, zone: 'active', phase: null, engagedBattleId: null, name: '1. pješadijska',
    counts: { small_arms: 21 }, capacity: { small_arms: 21 }, ...overrides
  };
}

function army(extra = {}) {
  return {
    groups: [depletedUnit()],
    reserveCounts: { small_arms: 1000 },
    pendingByCategory: {},
    spendable: 1e9,
    buyEnabled: false,
    ...extra
  };
}

const params = { budgetSharePercent: 50, newUnitMinRifles: 300 };

// REQ-SW-561: ranije planRecruit zahtijevao rifles > personnel, pa oslabljena jedinica nikad nije rasla.
test('oslabljena jedinica dobija ljude do formacije kad ima puske u Rezervi', () => {
  const plan = planRecruit(army(), params);
  const staff = plan.actions.filter((action) => action.kind === 'staff');
  assert.equal(staff.length, 1);
  assert.equal(staff[0].groupId, 1);
  assert.equal(staff[0].personnel, 600);
  assert.match(staff[0].reason, /\+579/);
});

test('bez izvora pusaka ostaje dopuna samo do pusaka u jedinici', () => {
  const plan = planRecruit(army({ reserveCounts: {}, buyEnabled: false }), params);
  assert.equal(plan.actions.filter((action) => action.kind === 'staff').length, 0);
});

test('vise pusaka u jedinici nego ljudi i bez Rezerve i dalje dopunjava do pusaka', () => {
  const plan = planRecruit(army({
    groups: [depletedUnit({ personnel: 21, counts: { small_arms: 200 }, capacity: { small_arms: 21 } })],
    reserveCounts: {},
    buyEnabled: false
  }), params);
  const staff = plan.actions.filter((action) => action.kind === 'staff');
  assert.equal(staff[0].personnel, 200);
});
