import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePenetratingDamage } from '../../src/combat/combatBalancePolicy.js';
import { resolveRoundCombatPoints, resolveSideCombatPoints } from '../../src/combat/combatPointsPolicy.js';

function createStack(overrides) {
  return {
    stackId: 1,
    engagementId: 1,
    participantId: 1,
    stateId: 1,
    stateName: 'Drzava',
    armyId: 1,
    armyName: 'Vojska',
    groupId: 1,
    groupName: 'Jedinica',
    name: 'Sredstvo',
    category: 'tanks',
    attack: 10,
    defense: 10,
    health: 10,
    quantity: 1,
    ...overrides
  };
}

test('avionski ATK se deli bez dupliranja, a vazdusni DEF daje glatko umanjenje', () => {
  const attackerStacks = [createStack({ category: 'aircraft', attack: 100, quantity: 2 })];
  const defenderStacks = [
    createStack({ stackId: 2, category: 'pvo', defense: 30, quantity: 2 }),
    createStack({ stackId: 3, category: 'aircraft', defense: 40, quantity: 1 })
  ];

  const { airPoints, aircraftAirShare, aircraftAirAttack, aircraftGroundAttack } = resolveSideCombatPoints(attackerStacks, defenderStacks);

  // Vazdusni ciljevi (1 avion) cine trecinu HELTH-a svih ciljeva (2 PVO + 1 avion).
  assert.equal(aircraftAirShare, 0.33333333);
  assert.ok(Math.abs(aircraftAirAttack + aircraftGroundAttack - 200) < 1e-6);
  const expected = (aircraftAirAttack * aircraftAirAttack) / (aircraftAirAttack + 4 * 100);
  assert.ok(Math.abs(airPoints - expected) < 1e-6);
});

test('jedan protivnicki helikopter ne odvlaci pola ATK aviona sa kopna', () => {
  const attackerStacks = [createStack({ category: 'aircraft', attack: 100, quantity: 10 })];
  const defenderStacks = [
    createStack({ stackId: 2, category: 'tanks', defense: 10, health: 100, quantity: 19 }),
    createStack({ stackId: 3, category: 'helicopters', defense: 10, health: 100, quantity: 1 })
  ];

  const points = resolveSideCombatPoints(attackerStacks, defenderStacks);
  assert.equal(points.aircraftAirShare, 0.05);
  assert.equal(points.aircraftGroundAttack, 950);

  const onlyAir = resolveSideCombatPoints(attackerStacks, [createStack({ stackId: 3, category: 'aircraft', quantity: 2 })]);
  assert.equal(onlyAir.aircraftAirShare, 1, 'protiv same avijacije ceo ATK aviona ide u vazduh');
});

test('ATK PVO ulazi u vazdusni fond samo kada protivnik ima avion ili helikopter', () => {
  const attackerStacks = [createStack({ category: 'pvo', attack: 50, quantity: 2 })];
  const groundOnlyDefender = [createStack({ stackId: 9, category: 'tanks', defense: 10, quantity: 1 })];
  const airDefender = [createStack({ stackId: 9, category: 'helicopters', defense: 0.0001, quantity: 1 })];

  assert.equal(resolveSideCombatPoints(attackerStacks, groundOnlyDefender).airPoints, 0);
  assert.equal(resolveSideCombatPoints(attackerStacks, groundOnlyDefender).pvoAttackCounted, false);

  const againstAir = resolveSideCombatPoints(attackerStacks, airDefender);
  assert.equal(againstAir.pvoAttackCounted, true);
  assert.equal(againstAir.airPoints, 99.9996);
  assert.equal(againstAir.groundPoints, 0);
});

test('kopneni fond ukljucuje avionski udar i PVO odbranu, bez PVO napada', () => {
  const attackerStacks = [
    createStack({ stackId: 1, category: 'artillery', attack: 40, quantity: 1 }),
    createStack({ stackId: 2, category: 'armored_vehicles', attack: 20, quantity: 1 }),
    createStack({ stackId: 3, category: 'tanks', attack: 60, quantity: 1 }),
    createStack({ stackId: 4, category: 'helicopters', attack: 80, quantity: 1 }),
    createStack({ stackId: 5, category: 'aircraft', attack: 500, quantity: 1 }),
    createStack({ stackId: 6, category: 'pvo', attack: 500, quantity: 1 })
  ];
  const defenderStacks = [
    createStack({ stackId: 7, category: 'tanks', defense: 50, quantity: 1 }),
    createStack({ stackId: 8, category: 'helicopters', defense: 30, quantity: 1 }),
    createStack({ stackId: 9, category: 'pvo', defense: 999, quantity: 1 }),
    createStack({ stackId: 10, category: 'aircraft', defense: 999, quantity: 1 })
  ];

  assert.equal(resolveSideCombatPoints(attackerStacks, defenderStacks).groundPoints, 42.48845992);
});

test('bez ATK-a nema stete; veliki DEF ne pravi fiksni plato od 20%', () => {
  const unarmedAttacker = [createStack({ category: 'tanks', attack: 0, quantity: 1 })];
  const weakAttacker = [createStack({ category: 'tanks', attack: 10, quantity: 1 })];
  const strongDefender = [
    createStack({ stackId: 2, category: 'tanks', defense: 500, quantity: 1 }),
    createStack({ stackId: 3, category: 'aircraft', defense: 500, quantity: 1 })
  ];

  const unarmed = resolveSideCombatPoints(unarmedAttacker, strongDefender);
  assert.equal(unarmed.airPoints, 0);
  assert.equal(unarmed.groundPoints, 0);

  const weak = resolveSideCombatPoints(weakAttacker, strongDefender);
  assert.equal(weak.airPoints, 0);
  assert.equal(weak.groundPoints, 0.04975124);
});

test('iste formule vaze za obe strane, a napadac vidi utvrdjen DEF odbrane', () => {
  const attackerStacks = [createStack({ category: 'tanks', attack: 100, defense: 40, quantity: 1 })];
  const defenderStacks = [createStack({ stackId: 2, category: 'tanks', attack: 60, defense: 20, quantity: 1 })];

  const { attacker, defender } = resolveRoundCombatPoints(attackerStacks, defenderStacks);

  assert.equal(attacker.groundPoints, 52.08333333);
  assert.equal(defender.groundPoints, 16.36363636);
});

test('svaki dodatni DEF smanjuje stetu, veci ATK povecava stetu', () => {
  const values = [0, 40, 80, 100, 500, 1000].map((defense) => resolvePenetratingDamage(100, defense));
  for (let i = 1; i < values.length; i++) assert.ok(values[i] < values[i - 1]);
  assert.equal(values[0], 100);
  assert.ok(values.at(-1) > 0);
  for (let attack = 10; attack < 500; attack += 10) {
    assert.ok(resolvePenetratingDamage(attack + 10, 100) > resolvePenetratingDamage(attack, 100));
  }
});

test('utvrdjenje prati sopstvenu teritoriju i ne pojacava vazdusni DEF', () => {
  const a = [createStack({ category: 'tanks', attack: 100, defense: 100 }),
    createStack({ stackId: 2, category: 'aircraft', attack: 100, defense: 100 })];
  const origin = resolveRoundCombatPoints(a, a, { frontPosition: 0 });
  const counterattack = resolveRoundCombatPoints(a, a, { frontPosition: -5 });
  assert.equal(origin.attacker.airPoints, counterattack.attacker.airPoints);
  assert.ok(origin.attacker.groundPoints < origin.defender.groundPoints);
  assert.equal(counterattack.attacker.groundPoints, origin.defender.groundPoints);
  assert.equal(counterattack.defender.groundPoints, origin.attacker.groundPoints);
});
