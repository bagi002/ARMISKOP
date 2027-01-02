import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyForcePlan, planArmyReform, planForceUnits, planObsoleteSales, planRecruit, resolvePeriodActivePercent, resolvePeriodOrganization, resolveSaleFactor
} from '../../../shared/military/index.js';
import { planDefenseOffer } from '../../../shared/government/offers/index.js';
import { WEAPON_CATEGORY_ORDER, resolveUnitCapacity } from '../../../shared/weapons/unitFormationPolicy.js';

const POINTS = { small_arms: 1, armored_vehicles: 24, tanks: 60, artillery: 35, pvo: 40, helicopters: 50, aircraft: 100 };
const offers = Object.fromEntries(Object.entries(POINTS).map(([category, points]) => [category, { price: points * 300, points }]));

// Jedinica sa punim ljudstvom, puškama i zadanim dijelom teškog naoružanja.
function unit(id, unitType, { heavy = 1, personnel = 600, quality = 1, order = null } = {}) {
  const capacity = resolveUnitCapacity(unitType, personnel, personnel);
  const counts = Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, category === 'small_arms' ? personnel : Math.floor(capacity[category] * heavy)]));
  const stacks = WEAPON_CATEGORY_ORDER.filter((category) => counts[category] > 0)
    .map((category) => ({ groupId: id, category, quantity: counts[category], unitPoints: POINTS[category] * quality }));
  const strength = stacks.reduce((sum, stack) => sum + stack.quantity * stack.unitPoints, 0);
  return {
    group: { id, type: 'unit', isDefault: false, unitType, personnel, name: `Jedinica ${id}`, zone: 'active', phase: null, engagedBattleId: null, counts, capacity },
    stacks, world: { id, cell: id, zone: 'active', phase: null, engagedBattleId: null, order, strength }
  };
}

function scene(units, cells = 400) {
  return {
    army: { groups: units.map((entry) => entry.group), stacks: units.flatMap((entry) => entry.stacks), reserveCounts: {}, pendingByCategory: {}, offers },
    world: { armyUnits: units.map((entry) => entry.world), ownStates: new Set([1]), cellCounts: new Map([[1, cells]]), stateArmyCount: 1 }
  };
}

const totalStrength = (units) => units.reduce((sum, entry) => sum + entry.world.strength, 0);

test('bez viška snage ne nestaje nijedna jedinica čije naoružanje ostale ne mogu primiti (REQ-SW-1532)', () => {
  const full = scene([unit(1, 'mechanized'), unit(2, 'mechanized'), unit(3, 'mechanized', { heavy: 0.5 })]);
  const plan = planArmyReform({ ...full, money: 0, slack: 0, pointPrice: 300 });
  assert.equal(plan.isShort, true);
  assert.deepEqual(plan.actions, []);
});

test('mala jedinica popunjava ostale kad novca za popunu nema, a sa novcem ostaje', () => {
  const units = [unit(1, 'armored', { heavy: 0.5 }), unit(2, 'armored', { heavy: 0.5 }), unit(3, 'armored', { personnel: 60 })];
  units[0].group.counts.small_arms = 500;
  const poor = planArmyReform({ ...scene(units), money: 0, slack: 0, pointPrice: 300 });
  assert.deepEqual(poor.actions.map((action) => action.groupId), [3]);
  const rich = planArmyReform({ ...scene(units), money: 1e9, slack: 0, pointPrice: 300 });
  assert.deepEqual(rich.actions, []);
  assert.equal(rich.isShort, false);
});

test('vojska veća od odobrene se smanjuje od najlošijih jedinica, najviše za višak i bez gubitka cijelog roda', () => {
  const units = [
    unit(1, 'infantry', { quality: 0.3 }), unit(2, 'infantry'), unit(3, 'infantry'), unit(4, 'air_defense', { heavy: 0, personnel: 300 }),
    ...Array.from({ length: 16 }, (_, index) => unit(5 + index, 'infantry'))
  ];
  const slack = units[0].world.strength + 10;
  const plan = planArmyReform({ ...scene(units), money: 1e9, slack, pointPrice: 300 });
  assert.deepEqual(plan.actions.map((action) => action.groupId), [1]);
  const more = planArmyReform({ ...scene(units), money: 1e9, slack: totalStrength(units), pointPrice: 300 });
  assert.equal(more.actions.length, 2, 'reforma ide postepeno');
  assert.ok(!more.actions.some((action) => action.groupId === 4), 'jedina PVO jedinica ostaje');
});

test('ispod osnovne odbrane teritorije se ne ide, a jedinice pod naređenjem igrača se ne diraju', () => {
  const units = [unit(1, 'infantry'), unit(2, 'infantry'), unit(3, 'infantry')];
  const small = planArmyReform({ ...scene(units, 1200), money: 1e9, slack: 1e9, pointPrice: 300 });
  assert.deepEqual(small.actions, []);
  const ordered = [unit(1, 'infantry', { order: { type: 'hold', issuedBy: 'player' } }), unit(2, 'infantry'), unit(3, 'infantry')];
  const plan = planArmyReform({ ...scene(ordered), money: 1e9, slack: 1e9, pointPrice: 300 });
  assert.deepEqual(plan.actions.map((action) => action.groupId), [2]);
});

test('dok traje reforma general ne kupuje za nove jedinice i ne pravi ih od Rezerve', () => {
  const army = { groups: [], reserveCounts: { small_arms: 900, tanks: 20 }, pendingByCategory: {}, spendable: 1e9, offers, reformHold: true };
  applyForcePlan(army, null);
  assert.deepEqual(army.forceUnits, []);
  const plan = planRecruit(army, { budgetSharePercent: 100, newUnitMinRifles: 50 });
  assert.deepEqual(plan.actions, []);
  assert.match(plan.skipped.join(' '), /reformiše/);
});

test('organizacija vojske se mijenja postepeno po godini (REQ-SW-1533)', () => {
  const [early, middle, modern] = [1945, 1975, 2020].map(resolvePeriodOrganization);
  const sum = (mix) => Object.values(mix).reduce((total, value) => total + value, 0);
  [early, middle, modern].forEach((entry) => assert.ok(Math.abs(sum(entry.forceMix) - 1) < 1e-9));
  assert.ok(early.forceMix.infantry > middle.forceMix.infantry && middle.forceMix.infantry > modern.forceMix.infantry);
  assert.ok(early.forceMix.helicopter < modern.forceMix.helicopter);
  assert.ok(modern.unitScale < early.unitScale);
  assert.ok(resolvePeriodActivePercent(50, early) < 50 && resolvePeriodActivePercent(50, modern) > 50);
  assert.equal(resolvePeriodActivePercent(50, null), 50);
  assert.equal(resolvePeriodOrganization(undefined), null);
});

test('nova jedinica se bira prema dobu', () => {
  const types = ['infantry', 'mechanized', 'armored', 'artillery', 'air_defense', 'aviation'];
  const groups = types.map((unitType, id) => ({ id, type: 'unit', isDefault: false, unitType }));
  const pick = (year) => planForceUnits({ groups, reserveCounts: {}, pendingByCategory: {}, organization: resolvePeriodOrganization(year) }, null, { minUnits: 1 })[0];
  assert.equal(pick(1950), 'infantry');
  assert.equal(pick(2015), 'helicopter');
});

test('zastarjelo se prodaje samo kupcu kojem treba, koji ima novca i kojem se isplati (REQ-SW-1534)', () => {
  const stack = { id: 7, name: 'Stari tenk', category: 'tanks', quantity: 30, price: 3000, unitPoints: 10 };
  const buyer = (extra) => ({ stateId: 2, name: 'Kupac', armyId: 5, gaps: { tanks: 8 }, spendable: 1e6, offers, ...extra });
  assert.equal(resolveSaleFactor(stack, offers.tanks), 99);
  const [sale] = planObsoleteSales({ stacks: [stack], buyers: [buyer()] });
  assert.equal(sale.quantity, 8);
  assert.equal(sale.total, 8 * 3000 * 0.99);
  assert.equal(planObsoleteSales({ stacks: [stack], buyers: [buyer({ spendable: 12000 })] })[0].quantity, 2, 'troši najviše polovinu novca vojske');
  assert.deepEqual(planObsoleteSales({ stacks: [{ ...stack, price: 9000 }], buyers: [buyer()] }), [], 'skuplje od nove ponude');
  assert.deepEqual(planObsoleteSales({ stacks: [stack], buyers: [buyer({ gaps: {} })] }), []);
});

test('koliko vojske vrijedi održavati zavisi od opasnosti i vrijednosti novca', () => {
  const warParams = { minTension: 60, chancePercent: 50 };
  const keep = (neighbors, worth) => planDefenseOffer({
    env: { own: 40000, allied: 0, neighbors, rivals: [] }, income: 1e6, cycleTurns: 4, budget: 4e6, keepCostPerPoint: 4
  }).keptStrength(worth);
  const neighbor = (relation, baseTension) => ({ id: 2, name: 'Susjed', relation, strength: 8000, baseTension, stake: 0.5, pact: false, enemy: false, warParams });
  assert.equal(keep([], 0.2), 0);
  const calm = keep([neighbor(40, 0)], 0.3);
  const danger = keep([neighbor(-60, 55)], 0.3);
  assert.ok(calm < 40000);
  assert.ok(danger > calm);
  assert.equal(keep([neighbor(-60, 55)], 0), 40000);
});
