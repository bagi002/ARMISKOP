import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArmyAttention, resolveArmyEngagements, resolveUnitFill } from '../../../frontend/src/utils/armyReviewUi.js';
import { buildWeaponActions } from '../../../frontend/src/utils/armyWeaponActionUi.js';
import { resolveAbsoluteMaximum } from '../../../shared/weapons/weaponLimits.js';

// Task 37 / REQ-SW-626: Sta fali i meni Akcije na redu oruzja.

test('popuna jedinice iz capacity; engagements broji aktivne bitke', () => {
  assert.equal(resolveUnitFill({ capacity: [{ current: 7, maximum: 10 }, { current: 3, maximum: 10 }] }), 0.5);
  assert.equal(resolveUnitFill({ fillRatio: 0.8 }), 0.8);
  assert.equal(resolveArmyEngagements([{ engagedBattleId: 1 }, { engagedBattleId: 1 }, { engagedBattleId: 2 }, {}]), 2);
});

test('Šta fali: jedinice ispod 70% i oprema (stanje / slabija od tržišta)', () => {
  const army = {
    groups: [
      { id: 1, type: 'unit', name: '1. pjes', isDefault: false, isReserve: false, capacity: [{ current: 5, maximum: 10 }] },
      { id: 2, type: 'unit', name: 'OK', isDefault: false, isReserve: false, capacity: [{ current: 9, maximum: 10 }] },
      { id: 3, type: 'holding', name: 'HQ', capacity: [{ current: 0, maximum: 10 }] }
    ],
    marketPoints: { tanks: 50 },
    weaponStacks: [
      { id: 10, name: 'Istroseno', quantity: 4, conditionPercent: 40, purchaseYear: 2000, modernizationLevel: 1 },
      { id: 11, name: 'Zastarjelo', category: 'tanks', unitPoints: 29, quantity: 2, conditionPercent: 90, purchaseYear: 2019, modernizationLevel: 0 },
      { id: 12, name: 'Staro, a jako', category: 'tanks', unitPoints: 30, quantity: 8, conditionPercent: 95, purchaseYear: 1980, modernizationLevel: 0 },
      { id: 13, name: 'Prazno', quantity: 0, conditionPercent: 10, purchaseYear: 1980, modernizationLevel: 0 }
    ]
  };
  const items = buildArmyAttention(army);
  assert.deepEqual(items.map((item) => item.key), ['unit-1', 'stack-10', 'stack-11']);
  assert.equal(items[0].action, 'Popuni jedinicu');
  assert.equal(items[1].action, 'Modernizuj');
  assert.match(items[2].description, /60% prosječne ponude/);
});

test('oprema na maksimumu kategorije se povlači, a ne modernizuje (REQ-SW-1500, Issue #1124)', () => {
  const ceiling = resolveAbsoluteMaximum('tanks');
  const maxed = { id: 20, name: 'Na granici', category: 'tanks', quantity: 3, conditionPercent: 50, modernizationLevel: 1, baseAttack: ceiling.attack, baseDefense: ceiling.defense, baseHealth: ceiling.health };
  const [item] = buildArmyAttention({ weaponStacks: [maxed] });
  assert.equal(item.action, 'Povuci / prodaj');
  assert.match(buildWeaponActions(maxed, { onModernize: () => {} }).find(({ key }) => key === 'modernize').disabledReason, /maksimumu svoje kategorije/);
});

test('meni Akcije: jedan spisak sa transfer/rezerva/vojska/MOD/povuci; busy blokira sve', () => {
  const calls = [];
  const stack = { id: 5, modernizationLevel: 1, actionStack: { id: 5 } };
  const actions = buildWeaponActions(stack, {
    onTransfer: () => calls.push('transfer'),
    onSendToReserve: () => calls.push('reserve'),
    onArmyTransfer: () => calls.push('army'),
    onModernize: () => calls.push('modernize'),
    onRetire: () => calls.push('retire')
  }, false, 99);
  assert.deepEqual(actions.map((action) => action.key), ['transfer', 'reserve', 'army', 'modernize', 'retire']);
  assert.match(actions.find((action) => action.key === 'modernize').label, /1\/3/);
  actions.forEach((action) => action.onClick());
  assert.deepEqual(calls, ['transfer', 'reserve', 'army', 'modernize', 'retire']);

  const busy = buildWeaponActions(stack, { onTransfer: () => {} }, true, 99);
  assert.ok(busy.every((action) => action.disabledReason === 'Radnja je u toku.'));

  const maxed = buildWeaponActions({ ...stack, modernizationLevel: 3 }, { onModernize: () => {}, onRetire: () => {} });
  assert.match(maxed.find((action) => action.key === 'modernize').disabledReason, /najviši nivo/i);
});
