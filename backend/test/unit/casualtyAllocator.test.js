import assert from 'node:assert/strict';
import test from 'node:test';
import { allocateSideCasualties as allocateWithRoundCap } from '../../src/combat/casualtyAllocator.js';

// Testovi reda unistenja proveravaju algoritam bez granice gubitaka po krugu; granica ima zasebne testove.
function allocateSideCasualties(targetStacks, funds) {
  return allocateWithRoundCap(targetStacks, { healthLossCap: Number.POSITIVE_INFINITY, ...funds });
}

let nextStackId = 1;

function createStack(overrides) {
  nextStackId += 1;

  return {
    stackId: nextStackId,
    engagementId: overrides.groupId ?? 1,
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

function totalLostByCategory(result, category) {
  return result.casualties
    .filter((casualty) => casualty.category === category)
    .reduce((total, casualty) => total + casualty.lostQuantity, 0);
}

test('vazdusni fond pogadja samo avione i helikoptere po kvalitetu', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'aircraft', health: 100, quantity: 1 }),
    createStack({ groupId: 1, category: 'helicopters', health: 50, quantity: 1 }),
    createStack({ groupId: 1, category: 'pvo', health: 40, quantity: 1 }),
    createStack({ groupId: 1, category: 'tanks', health: 30, quantity: 1 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 220, groundPoints: 0 });

  assert.deepEqual(
    result.destructionLog.map((entry) => entry.category),
    ['helicopters', 'aircraft']
  );
  assert.equal(result.airPointsExpired, 70);
});

test('vazdusni obracun se zaustavlja umesto da preskoci preziveli visi prioritet', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'aircraft', health: 200, quantity: 1 }),
    createStack({ groupId: 1, category: 'tanks', health: 10, quantity: 5 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 150, groundPoints: 0 });

  assert.equal(result.casualties.length, 0);
  assert.equal(result.airPointsExpired, 150);
});

test('kopneni fond unistava PVO ali nikada avion', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'aircraft', health: 10, quantity: 2 }),
    createStack({ groupId: 1, category: 'pvo', health: 10, quantity: 2 }),
    createStack({ groupId: 1, category: 'helicopters', health: 10, quantity: 1 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 1000 });

  assert.equal(totalLostByCategory(result, 'aircraft'), 0);
  assert.equal(totalLostByCategory(result, 'pvo'), 2);
  assert.equal(totalLostByCategory(result, 'helicopters'), 1);
});

test('gubici se rasporedjuju proporcionalno pocetnoj kolicini po jedinicama', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'tanks', health: 10, quantity: 10 }),
    createStack({ groupId: 2, category: 'tanks', health: 10, quantity: 2 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 60 });
  const lostByGroup = new Map();

  for (const casualty of result.casualties) {
    lostByGroup.set(casualty.groupId, (lostByGroup.get(casualty.groupId) ?? 0) + casualty.lostQuantity);
  }

  assert.equal(lostByGroup.get(1), 5);
  assert.equal(lostByGroup.get(2), 1);
});

test('u izabranoj jedinici prvo strada naoruzanje najloseg kvaliteta', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'tanks', name: 'Kvalitetni', attack: 90, defense: 90, health: 20, quantity: 1 }),
    createStack({ groupId: 1, category: 'tanks', name: 'Zastareli', attack: 10, defense: 10, health: 20, quantity: 1 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 20 });

  assert.equal(result.casualties.length, 1);
  assert.equal(result.casualties[0].weaponName, 'Zastareli');
});

test('poeni koji ne mogu platiti nijedan dozvoljeni cilj isticu bez parcijalnog ostecenja', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'tanks', health: 100, quantity: 3 })];

  const result = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 250 });

  assert.equal(result.casualties[0].lostQuantity, 2);
  assert.equal(result.groundPointsExpired, 50);
  assert.equal(result.groundPointsSpent, 200);
});

test('AIR i GROUND dele ciljeve bez dvostrukog gubitka helikoptera', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'helicopters', health: 25, quantity: 4 })];

  const result = allocateSideCasualties(targetStacks, { airPoints: 50, groundPoints: 50 });
  const totalLost = result.casualties.reduce((total, casualty) => total + casualty.lostQuantity, 0);

  assert.equal(totalLost, 3);
  assert.equal(result.survivingStacks[0].quantity, 1);
  assert.deepEqual(
    result.casualties.map((casualty) => casualty.domain),
    ['air', 'ground']
  );
});

test('AIR moze unistiti oba tipa vazdusnih ciljeva bez prenosa na kopno', () => {
  const targetStacks = [
    createStack({ groupId: 1, category: 'aircraft', health: 30, quantity: 1 }),
    createStack({ groupId: 1, category: 'helicopters', health: 20, quantity: 2 })
  ];

  const result = allocateSideCasualties(targetStacks, { airPoints: 70, groundPoints: 0 });

  assert.equal(totalLostByCategory(result, 'aircraft'), 1);
  assert.equal(totalLostByCategory(result, 'helicopters'), 2);
  assert.equal(result.airPointsExpired, 0);
});

test('nula poena uredno belezi nula gubitaka', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'tanks', health: 10, quantity: 2 })];

  const result = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 0 });

  assert.equal(result.casualties.length, 0);
  assert.equal(result.survivingStacks[0].quantity, 2);
});
