import test from 'node:test';
import assert from 'node:assert/strict';
import { STATE_BUDGET } from '../../../shared/economy/index.js';
import {
  adaptGuerrillaRecruit, pickUprisingTarget, planExileBudgetTransfers, restrictGuerrillaWeaponRoom, usesGuerrillaWeapons
} from '../../../shared/government/index.js';
import { applyForcePlan } from '../../../shared/military/index.js';

// REQ-SW-761, 762, 764 (Issue #113): vlada u egzilu trosi novac na gerilu i ceka priliku za ustanak.
test('novac iz skola, industrije i spoljnih ide vojsci i infrastrukturi', () => {
  const transfers = planExileBudgetTransfers({
    balances: { [STATE_BUDGET.EDUCATION]: 1000, [STATE_BUDGET.INDUSTRY]: 400, [STATE_BUDGET.FOREIGN]: -50 },
    mandatoryNext: { [STATE_BUDGET.INDUSTRY]: 100 }
  });
  assert.deepEqual(transfers, [
    { from: STATE_BUDGET.EDUCATION, to: STATE_BUDGET.MILITARY, amount: 750 },
    { from: STATE_BUDGET.EDUCATION, to: STATE_BUDGET.INFRASTRUCTURE, amount: 250 }
  ]);
});

test('gerila planira samo pjesadiju i puske', () => {
  const weaponRoom = restrictGuerrillaWeaponRoom(null);
  assert.equal(weaponRoom.small_arms, undefined);
  const offer = { productId: 1, name: 'x', price: 10, points: 1, maxQuantity: 100 };
  const army = {
    groups: [], stacks: [], reserveCounts: {}, pendingByCategory: {}, spendable: 100000, weaponRoom,
    offers: Object.fromEntries(['small_arms', 'armored_vehicles', 'artillery', 'pvo', 'tanks', 'helicopters', 'aircraft'].map((key) => [key, offer]))
  };
  applyForcePlan(army, null);
  assert.ok((army.forceUnits ?? []).every((type) => type === 'infantry'));
  assert.equal(army.forceWeapons?.aircraft ?? 0, 0);
});

test('prva gerilska jedinica ne ceka 300 pusaka, a pravila traju i na pocetku ustanka', () => {
  assert.equal(adaptGuerrillaRecruit({ newUnitMinRifles: 300 }).newUnitMinRifles, 100);
  assert.equal(adaptGuerrillaRecruit({ newUnitMinRifles: 50 }).newUnitMinRifles, 50);
  assert.equal(usesGuerrillaWeapons({ exile: true }), true);
  assert.equal(usesGuerrillaWeapons({ exile: false, uprisingWarActive: true, unitCount: 1 }), true);
  assert.equal(usesGuerrillaWeapons({ exile: false, uprisingWarActive: true, unitCount: 6 }), false);
  assert.equal(usesGuerrillaWeapons({ exile: false, uprisingWarActive: false, unitCount: 0 }), false);
});

test('tek nezavisna drzava je laksa meta ustanka', () => {
  const targets = [{ stateId: 7, name: 'Nova drzava', cities: [{ population: 500 }, { population: 400 }] }];
  const params = { minCities: 1, minStrengthPercent: 60, targetAtWarCounts: false };
  const input = { ourPoints: 15, pointsOf: () => 100, atWar: new Set() };
  assert.equal(pickUprisingTarget(targets, input, params).pick, null);
  assert.equal(pickUprisingTarget(targets, { ...input, newlyIndependent: new Set([7]) }, params).pick.reason, 'meta je tek proglasila nezavisnost');
});
