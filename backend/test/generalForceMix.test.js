import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyForcePlan, planBuy, planForceUnits, planRecruit, resolveFormationNeeds, unitWeapons
} from '../../shared/military/index.js';

function unit(id, unitType) {
  return { id, parentId: null, type: 'unit', isDefault: false, unitType, personnel: 600, zone: 'active', counts: {}, capacity: null };
}

function army(types, extra = {}) {
  return {
    groups: types.map((type, index) => unit(index + 1, type)), reserveCounts: {}, pendingByCategory: {}, spendable: 0, ...extra
  };
}

test('vojska bez RV i PVO planira vazduhoplovnu i PVO jedinicu i bez manjka snage (REQ-SW-498)', () => {
  assert.deepEqual(planForceUnits(army(['infantry', 'infantry', 'mechanized']), null), ['aviation', 'air_defense']);
  assert.deepEqual(planForceUnits(army(['infantry', 'aviation', 'air_defense']), null), []);
});

test('rod bez ponude na marketu ne ulazi u plan sastava', () => {
  const offers = { small_arms: { price: 1 }, pvo: { price: 1 } };
  assert.deepEqual(planForceUnits(army(['infantry'], { offers }), null), ['air_defense']);
});

test('kupovina trazi avione i PVO za planirane jedinice', () => {
  const plan = applyForcePlan(army(['infantry', 'mechanized']), null);
  const needs = resolveFormationNeeds(plan);
  const aviation = unitWeapons('aviation');
  const pvo = unitWeapons('air_defense');
  assert.equal(needs.aircraft, aviation.aircraft);
  assert.equal(needs.pvo, aviation.pvo + pvo.pvo);
  assert.equal(needs.small_arms, aviation.small_arms + pvo.small_arms);
  const buy = planBuy({ ...plan, spendable: 1e9, offers: { aircraft: { productId: 9, name: 'F-5', price: 10, maxQuantity: 99 } } },
    { budgetSharePercent: 50, maxQuantityPerOrder: 500, useTenders: false });
  assert.ok(buy.actions.some((action) => action.category === 'aircraft' && action.quantity === aviation.aircraft));
});

test('regrutacija od pristiglih aviona pravi vazduhoplovnu jedinicu, a puske za RV ne postaju pjesadija', () => {
  const params = { budgetSharePercent: 100, newUnitMinRifles: 50 };
  const kit = unitWeapons('aviation');
  const ready = applyForcePlan(army(['infantry'], { spendable: 1e9, reserveCounts: { ...kit, small_arms: 2000 } }), null);
  const created = planRecruit(ready, params).actions.filter((action) => action.kind === 'newUnit');
  assert.equal(created[0].unitType, 'aviation');
  assert.ok(created.every((action) => action.unitType !== 'infantry'));
  const waiting = applyForcePlan(army(['infantry'], { spendable: 1e9, reserveCounts: { small_arms: 2000 } }), null);
  assert.equal(planRecruit(waiting, params).actions.filter((action) => action.kind === 'newUnit').length, 0);
});
