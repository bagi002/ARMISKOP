import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRoundCombatPoints, resolveSideCombatPoints } from '../src/combat/combatPointsPolicy.js';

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

test('vazdusni fond sabira ATK aviona i oduzima DEF protivnickog PVO i aviona', () => {
  const attackerStacks = [createStack({ category: 'aircraft', attack: 100, quantity: 2 })];
  const defenderStacks = [
    createStack({ stackId: 2, category: 'pvo', defense: 30, quantity: 2 }),
    createStack({ stackId: 3, category: 'aircraft', defense: 40, quantity: 1 })
  ];

  const { airPoints } = resolveSideCombatPoints(attackerStacks, defenderStacks);

  assert.equal(airPoints, 200 - 60 - 40);
});

test('ATK PVO ulazi u vazdusni fond samo kada protivnik ima avion ili helikopter', () => {
  const attackerStacks = [createStack({ category: 'pvo', attack: 50, quantity: 2 })];
  const groundOnlyDefender = [createStack({ stackId: 9, category: 'tanks', defense: 10, quantity: 1 })];
  const airDefender = [createStack({ stackId: 9, category: 'helicopters', defense: 0.0001, quantity: 1 })];

  assert.equal(resolveSideCombatPoints(attackerStacks, groundOnlyDefender).airPoints, 0);
  assert.equal(resolveSideCombatPoints(attackerStacks, groundOnlyDefender).pvoAttackCounted, false);

  const againstAir = resolveSideCombatPoints(attackerStacks, airDefender);
  assert.equal(againstAir.pvoAttackCounted, true);
  assert.equal(againstAir.airPoints, 100);
});

test('kopneni fond koristi ATK artiljerije, oklopnih vozila, tenkova i helikoptera', () => {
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

  assert.equal(resolveSideCombatPoints(attackerStacks, defenderStacks).groundPoints, 200 - 80);
});

test('negativan rezultat oba fonda ogranicava se na nulu', () => {
  const weakAttacker = [createStack({ category: 'tanks', attack: 1, quantity: 1 })];
  const strongDefender = [
    createStack({ stackId: 2, category: 'tanks', defense: 500, quantity: 1 }),
    createStack({ stackId: 3, category: 'aircraft', defense: 500, quantity: 1 })
  ];

  const points = resolveSideCombatPoints(weakAttacker, strongDefender);

  assert.equal(points.airPoints, 0);
  assert.equal(points.groundPoints, 0);
});

test('iste formule vaze za obe strane borbenog kruga', () => {
  const attackerStacks = [createStack({ category: 'tanks', attack: 100, defense: 40, quantity: 1 })];
  const defenderStacks = [createStack({ stackId: 2, category: 'tanks', attack: 60, defense: 20, quantity: 1 })];

  const { attacker, defender } = resolveRoundCombatPoints(attackerStacks, defenderStacks);

  assert.equal(attacker.groundPoints, 80);
  assert.equal(defender.groundPoints, 20);
});
