import assert from 'node:assert/strict';
import test from 'node:test';
import { allocateSideCasualties } from '../../src/combat/casualtyAllocator.js';
import { resolveBattleRound } from '../../src/combat/battleRoundResolver.js';
import { resolveRoundCombatPoints } from '../../src/combat/combatPointsPolicy.js';
import { applyRoundAdjustments } from '../../src/combat/battleRoundAdjustmentPolicy.js';
import { normalizeDefeatedFront, resolveFrontShift } from '../../src/combat/territoryPolicy.js';
import { resolveCarriedDamageAfterRound } from '../../src/combat/combatBalancePolicy.js';

const w = (id, category, attack, defense, health, quantity = 1, groupId = id) =>
  ({ stackId: id, engagementId: groupId, groupId, name: category, category, attack, defense, health, quantity });
const lost = (r, category) => r.casualties.filter((x) => x.category === category).reduce((n, x) => n + x.lostQuantity, 0);
const battle = { targetTerritory: 100, backlineTerritory: 100, frontPosition: 0 };

test('regresija neunistivosti: avion skuplji od limita moze pasti, uz zabelezen izuzetak', () => {
  const targets = [w(1, 'aircraft', 100, 60, 400, 2), w(2, 'pvo', 50, 50, 100)];
  const r = allocateSideCasualties(targets, { airPoints: 10000, groundPoints: 0 });
  assert.equal(r.nominalHealthLossCap, 315);
  assert.equal(r.healthLossCap, 400);
  assert.equal(r.healthLossCapException, true);
  assert.equal(lost(r, 'aircraft'), 1);
  assert.equal(lost(r, 'pvo'), 0);
  const insufficient = allocateSideCasualties(targets, { airPoints: 399, groundPoints: 0 });
  assert.equal(insufficient.casualties.length, 0, 'izuzetak ne stvara poene');
});

test('PVO fond nikad ne prelazi u tenkove; GROUND unistava PVO', () => {
  const attacker = [w(1, 'pvo', 100, 50, 100, 10)];
  const defender = [w(2, 'helicopters', 10, 10, 50), w(3, 'tanks', 10, 10, 100, 20)];
  const points = resolveRoundCombatPoints(attacker, defender).attacker;
  const result = allocateSideCasualties(defender, points);
  assert.equal(lost(result, 'helicopters'), 1);
  assert.equal(lost(result, 'tanks'), 0);
  assert.equal(points.groundPoints, 0);
  assert.ok(lost(allocateSideCasualties(attacker, { airPoints: 0, groundPoints: 100000 }), 'pvo') > 0);
});

test('zajednicki limit ostavlja oba domena aktivnim; nema dvostrukih gubitaka', () => {
  const targets = [w(1, 'aircraft', 100, 50, 100, 10), w(2, 'tanks', 100, 50, 100, 10)];
  const result = allocateSideCasualties(targets, { airPoints: 10000, groundPoints: 10000 });
  assert.ok(lost(result, 'aircraft') > 0);
  assert.ok(lost(result, 'tanks') > 0);
  assert.equal(lost(result, 'aircraft') + lost(result, 'tanks'), 7);
  assert.equal(result.airPointsSpent + result.groundPointsSpent, 700);
  const shared = allocateSideCasualties([w(3, 'helicopters', 10, 10, 50, 5)], { airPoints: 1000, groundPoints: 1000 });
  assert.ok(lost(shared, 'helicopters') <= 5);
});

test('ista oprema u drugim grupama ima iste gubitke po modelu', () => {
  const low = w(1, 'armored_vehicles', 10, 10, 10, 10, 1);
  const high = w(2, 'tanks', 100, 100, 100, 10, 1);
  const funds = { airPoints: 0, groundPoints: 120 };
  const together = allocateSideCasualties([low, high], funds);
  const apart = allocateSideCasualties([low, { ...high, groupId: 2 }], funds);
  for (const cat of ['armored_vehicles', 'tanks']) assert.equal(lost(together, cat), lost(apart, cat));
  // HELTH udeo ~100:1000 — gubici prate udeo, ne „prvo sve oklopna pa tenkovi“.
  assert.equal(lost(together, 'armored_vehicles'), 2);
  assert.equal(lost(together, 'tanks'), 1);
});

test('puske ne gutaju sav GROUND fond prije teškog naoruzanja (REQ-SW-106 battle-v6)', () => {
  const rifles = w(1, 'small_arms', 1, 1, 1, 1000, 1);
  const tanks = w(2, 'tanks', 50, 50, 100, 10, 2);
  const result = allocateSideCasualties([rifles, tanks], { airPoints: 0, groundPoints: 200 });
  assert.ok(lost(result, 'tanks') >= 1, 'tenkovi moraju stradati dok ima pusaka');
  assert.ok(lost(result, 'small_arms') > 0, 'puske i dalje gube udeo');
  assert.ok(lost(result, 'small_arms') < 200, 'ne sme otici skoro sav fond samo u puske');
});

test('velicina cilja ne povecava tempo, a mali manevar ogranicava ogromnu podrsku', () => {
  const args = { attackerPushPoints: 100, defenderPushPoints: 75,
    attackerManeuverStrength: 10000, defenderManeuverStrength: 10000,
    attackerCanOccupy: true, defenderCanOccupy: true };
  // 10000 * 0.31 km2 * (0.25 / 0.5) = 1550 km2
  assert.equal(resolveFrontShift({ ...args, targetTerritory: 20000 }).shift, 1550);
  assert.equal(resolveFrontShift({ ...args, targetTerritory: 100000 }).shift, 1550);
  assert.equal(resolveFrontShift({ ...args, targetTerritory: 100 }).shift, 25, 'mala operacija: najvise cetvrtina dubine');
  assert.equal(resolveFrontShift({ ...args, targetTerritory: 100000, attackerManeuverStrength: 100 }).shift, 16);
  const a = [w(1, 'tanks', 30, 30, 100), w(2, 'aircraft', 200, 100, 400, 1000)];
  const d = [w(3, 'tanks', 10, 10, 100, 10)];
  const r = resolveBattleRound({ battle: { ...battle, targetTerritory: 10000 }, attackerStacks: a, defenderStacks: d });
  assert.ok(r.frontShift <= Math.round((30 + 30 * 0.8 + 100 * 0.3) * 0.31), 'tempo odredjuje jedan tenk, ne avioni');
});

test('tempo raste sa prednoscu do punog tempa pri odnosu 2:1 i odbrana potiskuje u zaledje', () => {
  const base = { attackerManeuverStrength: 1000, defenderManeuverStrength: 1000,
    attackerCanOccupy: true, defenderCanOccupy: true, targetTerritory: 100000, backlineTerritory: 100000 };
  assert.equal(resolveFrontShift({ ...base, attackerPushPoints: 110, defenderPushPoints: 100 }).shift, 56);
  assert.equal(resolveFrontShift({ ...base, attackerPushPoints: 200, defenderPushPoints: 100 }).shift, 310);
  assert.equal(resolveFrontShift({ ...base, attackerPushPoints: 1000, defenderPushPoints: 100 }).shift, 310);
  assert.equal(resolveFrontShift({ ...base, attackerPushPoints: 100, defenderPushPoints: 200 }).shift, -310);
  assert.equal(resolveFrontShift({ ...base, backlineTerritory: 400, attackerPushPoints: 100, defenderPushPoints: 200 }).shift, -100);
});

test('unistena strana ne dobija teritoriju; eksplicitna GM korekcija ostaje moguca', () => {
  const a = [w(1, 'tanks', 1, 1, 100)];
  const d = [w(2, 'tanks', 1000, 100, 100, 10)];
  const input = { battle: { ...battle, frontPosition: 50 }, attackerStacks: a, defenderStacks: d };
  const r = resolveBattleRound(input);
  assert.equal(r.completionReason, 'attacker_forces_destroyed');
  assert.equal(r.frontPositionAfter, 0);
  const approved = applyRoundAdjustments({ ...input, roundResult: r, approval: { frontPositionAfter: 20 } });
  assert.equal(approved.frontPositionAfter, 20);
  assert.equal(approved.balance.frontManuallyAdjusted, true);
  assert.equal(normalizeDefeatedFront(-20, 'defender_withdrawal'), 0);
  assert.equal(normalizeDefeatedFront(-20, 'attacker_withdrawal'), -20);
  assert.equal(normalizeDefeatedFront(20, 'mutual_destruction'), 0);
});

test('tacka 8 ostaje: prenos je ogranicen fond strane, bez trajnog ostecenja sredstva', () => {
  const targets = [w(1, 'helicopters', 10, 10, 100)];
  const r = allocateSideCasualties(targets, { airPoints: 99, groundPoints: 199 });
  assert.deepEqual(resolveCarriedDamageAfterRound(r), { air: 99, ground: 199 });
  assert.equal(r.survivingStacks[0].health, 100);
  assert.equal(r.survivingStacks[0].quantity, 1);
});
