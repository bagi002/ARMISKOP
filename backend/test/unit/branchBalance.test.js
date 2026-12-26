import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyForcePlan, describeBranchBalance, planBuy, planForceUnits, planModernize, planRecruit, resolveAirPointRoom, resolveFormationGaps
} from '../../../shared/military/index.js';

// REQ-SW-765 (Issue #116): KoV prvi, RV i PVO zadnji; odnos 3:1 po poenima i najmanje 1000 poena KoV.
const CATEGORIES = ['small_arms', 'armored_vehicles', 'tanks', 'artillery', 'pvo', 'helicopters', 'aircraft'];
const offers = Object.fromEntries(CATEGORIES.map((category, index) => [category, {
  productId: index + 1, name: category, price: 10, points: category === 'aircraft' ? 70 : 35, maxQuantity: 1000
}]));
const AIR = ['aviation', 'air_defense', 'helicopter'];

function army(land, air, extra = {}) {
  return {
    groups: [{ id: 1, parentId: null, type: 'unit', isDefault: false, unitType: 'infantry', personnel: 600, zone: 'active', counts: {}, capacity: null }],
    stacks: [], reserveCounts: {}, pendingByCategory: {}, spendable: 1e9, offers, branchPoints: { land, air }, ...extra
  };
}

test('prostor za RV i PVO je trecina KoV, a ispod 1000 poena KoV ga nema', () => {
  assert.equal(resolveAirPointRoom({ land: 999, air: 0 }), 0);
  assert.equal(resolveAirPointRoom({ land: 1000, air: 0 }), 1000 / 3);
  assert.equal(resolveAirPointRoom({ land: 3000, air: 1200 }), 0);
  assert.equal(resolveAirPointRoom(null), Infinity);
});

test('bez dovoljno KoV plan nema RV i PVO, ni tender za njih', () => {
  for (const [land, air] of [[900, 0], [3000, 1000]]) {
    const plan = planForceUnits(army(land, air), null, { minUnits: 4 });
    assert.equal(plan.length, 4);
    assert.ok(plan.every((type) => !AIR.includes(type)));
    assert.deepEqual(applyForcePlan(army(land, air, { offers: {} }), null).forceTenders.filter((entry) => AIR.includes(entry.unitType)), []);
  }
  assert.ok(planForceUnits(army(9000, 0), null).includes('aviation'));
});

test('kupovina i popuna ne prelaze odnos 3:1, a KoV se kupuje prije aviona', () => {
  const planned = applyForcePlan(army(3000, 400), null, { growth: { surplusGrowth: true, surplusReserveTurns: 0, surplusMaxUnits: 5, obligations: 0 } });
  const gaps = resolveFormationGaps(planned);
  const added = gaps.pvo * 35 + gaps.helicopters * 35 + gaps.aircraft * 70;
  assert.ok(added > 0 && added <= 600);
  const order = planBuy(planned, { budgetSharePercent: 100, maxQuantityPerOrder: 5000, useTenders: false }).actions.map((action) => action.category);
  assert.ok(order.indexOf('armored_vehicles') < order.indexOf('pvo'));
  assert.ok(Math.max(...['pvo', 'helicopters'].map((entry) => order.indexOf(entry))) < (order.indexOf('aircraft') + 1 || Infinity));
});

test('ni oruzje iz Rezerve ne pravi jedinicu PVO prije 1000 poena KoV', () => {
  const held = { small_arms: 600, pvo: 15 };
  const recruit = (land) => planRecruit(army(land, 0, { reserveCounts: held, forceUnits: [] }), { budgetSharePercent: 100, newUnitMinRifles: 50 })
    .actions.filter((action) => action.kind === 'newUnit').map((action) => action.unitType);
  assert.ok(!recruit(900).includes('air_defense'));
  assert.ok(recruit(1500).includes('air_defense'));
});

test('modernizacija RV ne pogorsava odnos; izvjestaj navodi zasto RV ceka', () => {
  const stacks = [{ id: 1, category: 'aircraft', name: 'F', quantity: 10, modernizationLevel: 0, quote: { unitCost: 1, pointsGain: 10 } }];
  const params = { budgetSharePercent: 100, priceFactor: 1 };
  assert.equal(planModernize(army(1200, 900, { stacks }), params).actions.length, 0);
  assert.equal(planModernize(army(1500, 450, { stacks }), params).actions[0].quantity, 5);
  assert.match(describeBranchBalance({ land: 900, air: 0 }), /900 od 1000/);
  assert.match(describeBranchBalance({ land: 2000, air: 1000 }), /3:1/);
  assert.equal(describeBranchBalance({ land: 6000, air: 1000 }), '');
});
