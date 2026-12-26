import assert from 'node:assert/strict';
import test from 'node:test';
import { planRetire } from '../../../shared/military/index.js';

const PARAMS = { minConditionPercent: 40, retireObsolete: true, obsoletePercent: 40 };

function army(overrides = {}) {
  return {
    groups: [{ id: 1, engagedBattleId: null, isDefault: true }],
    stacks: [],
    reserveCounts: {},
    reserveGroupId: 1,
    offers: { small_arms: { productId: 1, name: 'AKM', price: 10, points: 100, maxQuantity: 50 } },
    ...overrides
  };
}

test('planRetire: prazan plan daje napomenu o pragu i Rezervi (REQ-SW-726)', () => {
  const empty = planRetire(army(), PARAMS);
  assert.deepEqual(empty.actions, []);
  assert.equal(empty.skipped.length, 1);
  assert.match(empty.skipped[0], /Nema naoružanja ispod 40% stanja/);
  assert.match(empty.skipped[0], /u Rezervi nema naoružanja/);
  assert.match(empty.skipped[0], /AKM 100 poena/);

  const modernReserve = planRetire(army({
    stacks: [{
      id: 3, groupId: 1, category: 'small_arms', name: 'Nova', quantity: 10,
      condition: 1, inTransit: false, inReserve: true, unitPoints: 95
    }],
    reserveCounts: { small_arms: 10 }
  }), PARAMS);
  assert.deepEqual(modernReserve.actions, []);
  assert.match(modernReserve.skipped[0], /zastarjelog u Rezervi nema/);
  assert.match(modernReserve.skipped[0], /AKM 100 poena/);
});

test('planRetire: vidi zastarjelo u podstablu Rezerve (inReserve), ne samo reserveGroupId', () => {
  const plan = planRetire(army({
    stacks: [{
      id: 9, groupId: 22, category: 'small_arms', name: 'Stara puska', quantity: 20,
      condition: 1, inTransit: false, inReserve: true, unitPoints: 30
    }],
    reserveCounts: { small_arms: 20 }
  }), PARAMS);
  assert.equal(plan.actions.length, 1);
  assert.equal(plan.actions[0].stackId, 9);
  assert.equal(plan.actions[0].quantity, 20);
  assert.deepEqual(plan.skipped, []);
});

test('planRetire: iskljuceno zastarjelo i dalje napominje u praznom izvjestaju', () => {
  const plan = planRetire(army(), { ...PARAMS, retireObsolete: false });
  assert.deepEqual(plan.actions, []);
  assert.match(plan.skipped[0], /povlačenje zastarjelog iz Rezerve je isključeno/);
});
