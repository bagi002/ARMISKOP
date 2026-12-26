import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyForcePlan, planAirBases, planBuy, planRefill, resolveFrontEnemies, resolveThreatIds, unitWeapons
} from '../../../shared/military/index.js';

// REQ-SW-515: ispravke AI generala i ministra odbrane.
function unit(id, unitType, extra = {}) {
  return { id, parentId: null, type: 'unit', isDefault: false, unitType, personnel: 600, zone: 'active', counts: {}, capacity: null, ...extra };
}

const BUY_PARAMS = { budgetSharePercent: 100, maxQuantityPerOrder: 500, useTenders: true, tenderMinQuantity: 20, tenderDeadlineTurns: 8 };

test('obavezna avijacija bez ponude na marketu dobija tender za naoruzanje jedne jedinice', () => {
  const offers = { small_arms: { productId: 1, name: 'Puska', price: 1, maxQuantity: 9999 }, pvo: { productId: 2, name: 'PVO', price: 1, maxQuantity: 99 } };
  const army = applyForcePlan({
    groups: [unit(1, 'infantry')], reserveCounts: { aircraft: 1 }, pendingByCategory: {}, spendable: 1e6, offers, openTenderCategories: []
  }, null);
  assert.deepEqual(army.forceTenders.map((entry) => [entry.category, entry.quantity]), [['aircraft', unitWeapons('aviation').aircraft - 1]]);
  const tenders = planBuy(army, BUY_PARAMS).actions.filter((action) => action.kind === 'tender');
  assert.deepEqual(tenders.map((action) => action.category), ['aircraft']);
  const open = applyForcePlan({ ...army, openTenderCategories: ['aircraft'] }, null);
  assert.equal(open.forceTenders.length, 0);
});

test('manjak preko kolicine najbolje ponude kupuje se i od alternativa', () => {
  const offers = {
    tanks: {
      productId: 1, name: 'A', price: 10, maxQuantity: 3,
      alternatives: [{ productId: 2, name: 'B', price: 12, maxQuantity: 5 }, { productId: 3, name: 'C', price: 15, maxQuantity: 99 }]
    }
  };
  const army = {
    groups: [unit(1, 'armored', { capacity: { tanks: 10 } })], reserveCounts: {}, pendingByCategory: {}, spendable: 1e6, offers,
    forceWeapons: {}, forceUnits: []
  };
  const buys = planBuy(army, BUY_PARAMS).actions.filter((action) => action.kind === 'buy');
  assert.deepEqual(buys.map((action) => [action.productId, action.quantity]), [[1, 3], [2, 5], [3, 2]]);
  assert.deepEqual(buys[0].offer.alternatives, []);
});

// REQ-SW-721: skup "najbolji" artikal ne smije svaki potez blokirati kupovinu / gutati stednju jeftinijim kategorijama.
test('kad najbolja ponuda ne staje u budzet kupuje se jeftinija alternativa', () => {
  const offers = {
    pvo: {
      productId: 1, name: 'Chaparral', price: 50000, maxQuantity: 10,
      alternatives: [
        { productId: 2, name: 'Srednji', price: 20000, maxQuantity: 10 },
        { productId: 3, name: 'Strela', price: 8000, maxQuantity: 10 }
      ]
    },
    small_arms: { productId: 9, name: 'Puska', price: 100, maxQuantity: 999 }
  };
  const army = {
    groups: [unit(1, 'air_defense', { capacity: { pvo: 4 } })],
    reserveCounts: {}, pendingByCategory: {}, spendable: 9000, offers, forceWeapons: {}, forceUnits: ['air_defense']
  };
  const plan = planBuy(army, BUY_PARAMS);
  const buys = plan.actions.filter((action) => action.kind === 'buy');
  assert.deepEqual(buys.map((action) => [action.productId, action.quantity]), [[3, 1]]);
  assert.equal(buys.some((action) => action.category === 'small_arms'), false);
});

test('kad nista ne staje u budzet stedi za najjeftiniji komad umjesto jeftinijih kategorija', () => {
  const offers = {
    pvo: {
      productId: 1, name: 'Chaparral', price: 50000, maxQuantity: 10,
      alternatives: [{ productId: 3, name: 'Strela', price: 20000, maxQuantity: 10 }]
    },
    small_arms: { productId: 9, name: 'Puska', price: 100, maxQuantity: 999 }
  };
  const army = {
    groups: [
      unit(1, 'air_defense', { capacity: { pvo: 2 } }),
      unit(2, 'infantry', { capacity: { small_arms: 100 }, counts: {} })
    ],
    reserveCounts: {}, pendingByCategory: {}, spendable: 5000, offers, forceWeapons: {}, forceUnits: ['air_defense']
  };
  const plan = planBuy(army, BUY_PARAMS);
  assert.equal(plan.actions.filter((action) => action.kind === 'buy').length, 0);
  assert.ok(plan.skipped.some((text) => text.includes('štedi') && text.includes('Strela')));
});

test('stednja za skupi rod ne guta budzet kad regrutacija ceka puske (REQ-SW-740)', () => {
  const offers = {
    aircraft: { productId: 1, name: 'F-15CE', price: 31112, maxQuantity: 10 },
    small_arms: { productId: 9, name: 'Puska', price: 10, maxQuantity: 9999 }
  };
  const army = {
    groups: [unit(1, 'aviation', { capacity: { aircraft: 4 } })],
    reserveCounts: {}, pendingByCategory: {}, spendable: 2000, offers, forceWeapons: { small_arms: 300 }, forceUnits: ['aviation']
  };
  const buys = planBuy(army, BUY_PARAMS).actions.filter((action) => action.kind === 'buy');
  assert.deepEqual(buys.map((action) => [action.category, action.quantity]), [['small_arms', 200]]);
  const rich = planBuy({ ...army, spendable: 1e6 }, BUY_PARAMS).actions.filter((action) => action.kind === 'buy');
  assert.ok(rich.some((action) => action.category === 'aircraft'));
});

test('pokrivena regrutacija ne daje prioritet puskama za postojecu formaciju (REQ-SW-740)', () => {
  const offers = {
    aircraft: { productId: 1, name: 'F-15CE', price: 31112, maxQuantity: 10 },
    small_arms: { productId: 9, name: 'Puska', price: 10, maxQuantity: 9999 }
  };
  const army = {
    groups: [unit(1, 'aviation', { capacity: { aircraft: 4 } }), unit(2, 'infantry', { capacity: { small_arms: 500 } })],
    reserveCounts: { small_arms: 300 }, pendingByCategory: {}, spendable: 2000, offers, forceWeapons: { small_arms: 300 }, forceUnits: ['aviation']
  };
  const plan = planBuy(army, BUY_PARAMS);
  assert.equal(plan.actions.filter((action) => action.kind === 'buy').length, 0);
  assert.ok(plan.skipped.some((text) => text.includes('štedi') && text.includes('F-15CE')));
  // Ugovorene isporuke pokrivaju dio: prioritet samo za nepokriven ostatak (100 od 300 potrebnih).
  const part = planBuy({ ...army, reserveCounts: {}, pendingByCategory: { small_arms: 200 }, groups: [army.groups[0]], spendable: 5000 }, BUY_PARAMS);
  assert.deepEqual(part.actions.filter((action) => action.kind === 'buy').map((action) => [action.category, action.quantity]), [['small_arms', 100]]);
});

test('bez ponude puska nepokrivena regrutacija ide na tender prije stednje za avion (REQ-SW-740)', () => {
  const army = {
    groups: [unit(1, 'aviation', { capacity: { aircraft: 4 } })],
    reserveCounts: {}, pendingByCategory: {}, spendable: 2000, forceWeapons: { small_arms: 600 }, forceUnits: ['aviation'],
    offers: { aircraft: { productId: 1, name: 'F-15CE', price: 31112, maxQuantity: 10 } }
  };
  const plan = planBuy(army, { ...BUY_PARAMS, useTenders: true, tenderMinQuantity: 100, tenderDeadlineTurns: 3 });
  const tenders = plan.actions.filter((action) => action.kind === 'tender');
  assert.deepEqual(tenders.map((action) => [action.category, action.quantity]), [['small_arms', 500]]);
});

test('popuna ne planira jedinicu kojoj prethodne uzmu svo naoruzanje iz Rezerve', () => {
  const army = {
    reserveCounts: { pvo: 2 },
    groups: [
      unit(1, 'air_defense', { name: 'Prva', capacity: { pvo: 5 }, counts: {} }),
      unit(2, 'air_defense', { name: 'Druga', capacity: { pvo: 5 }, counts: {} })
    ]
  };
  assert.deepEqual(planRefill(army, { fillThresholdPercent: 90 }).map((action) => action.name), ['Prva']);
});

// Red od 3 celije: clanice 2 i 3 konfederacije 1, pa neprijatelj 9.
function confederationWorld() {
  return {
    stateId: 1, ownStates: new Set([1, 2, 3]), enemies: new Set([9]), grid: { cols: 3, rows: 1 },
    holderByCell: new Map([[0, 2], [1, 3], [2, 9]]), cities: [{ id: 5, cell: 0, holderStateId: 2 }], airBases: [], airBaseRadiusKm: 0
  };
}

test('konfederacija vidi front i granicu preko celija svojih clanica', () => {
  const world = confederationWorld();
  assert.deepEqual([...resolveFrontEnemies(world)], [9]);
  const plan = planAirBases(world, { onlyAtWar: true, maxPerTurn: 1, minUncoveredCells: 99 });
  assert.notEqual(plan.notes[0], 'Nema granice prema neprijatelju.');
});

// U miru: lijevo hladan susjed (-15), desno neprijateljski (-40); own u sredini.
function peaceThreatWorld({ relationOf, warPlan = null } = {}) {
  return {
    stateId: 1, ownStates: new Set([1]), enemies: new Set(), grid: { cols: 3, rows: 1 },
    holderByCell: new Map([[0, 2], [1, 1], [2, 3]]),
    cities: [{ id: 1, cell: 1, holderStateId: 1 }], airBases: [], airBaseRadiusKm: 0,
    relationOf: relationOf ?? ((_from, to) => (to === 3 ? -40 : -15)),
    warPlan
  };
}

test('u miru onlyAtWar bira najgoreg susjeda po odnosu (<= -20)', () => {
  const world = peaceThreatWorld();
  assert.deepEqual([...resolveThreatIds(world, true)], [3]);
  const plan = planAirBases(world, { onlyAtWar: true, maxPerTurn: 1, minUncoveredCells: 1 });
  assert.notEqual(plan.notes[0], 'Nema granice prema neprijatelju.');
  assert.ok(!plan.notes[0].startsWith('Nema neprijateljski'));
  assert.ok(plan.notes[0].includes('graničnih'));
});

test('u miru onlyAtWar bez lose odnosa i bez warPlan ne gradi', () => {
  const world = peaceThreatWorld({ relationOf: () => -10 });
  assert.deepEqual([...resolveThreatIds(world, true)], []);
  const plan = planAirBases(world, { onlyAtWar: true, maxPerTurn: 1, minUncoveredCells: 1 });
  assert.equal(plan.actions.length, 0);
  assert.match(plan.notes[0], /neprijateljski raspoloženog susjeda/);
});

test('u miru onlyAtWar preferira metu rata u pripremi nad gorim odnosom', () => {
  const world = peaceThreatWorld({
    relationOf: (_from, to) => (to === 3 ? -40 : -25),
    warPlan: { targetId: 2, readyTurn: 5 }
  });
  assert.deepEqual([...resolveThreatIds(world, true)], [2]);
});
