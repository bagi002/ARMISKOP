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

test('granica gubitaka po krugu stiti stranu od potpunog unistenja u jednom krugu', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'tanks', health: 10, quantity: 10 })];

  const result = allocateWithRoundCap(targetStacks, { airPoints: 0, groundPoints: 1000 });
  const totalLost = result.casualties.reduce((total, casualty) => total + casualty.lostQuantity, 0);

  assert.equal(result.healthLossCap, 35);
  assert.equal(totalLost, 3);
  assert.equal(result.survivingStacks[0].quantity, 7);
  assert.equal(result.groundPointsExpired, 970);
});

test('granica gubitaka uvek dozvoljava gubitak najslabijeg primerka', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'tanks', health: 500, quantity: 1 })];

  const result = allocateWithRoundCap(targetStacks, { airPoints: 0, groundPoints: 600 });

  assert.equal(result.healthLossCap, 500);
  assert.equal(result.survivingStacks.length, 0);
});

test('granica gubitaka je zajednicka za AIR i GROUND fond', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'tanks', health: 10, quantity: 10 })];

  const result = allocateWithRoundCap(targetStacks, { airPoints: 20, groundPoints: 100 });

  assert.deepEqual(
    result.casualties.map((casualty) => [casualty.domain, casualty.lostQuantity]),
    [['ground', 3]]
  );
});

test('kopnena vatra placa helikopter dvostrukim HELTH-om, a vazdusna jednostrukim', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'helicopters', health: 20, quantity: 2 })];

  const groundOnly = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 39 });
  assert.equal(groundOnly.casualties.length, 0, '39 poena nije dovoljno za 2 x 20 HELTH');
  assert.equal(groundOnly.groundPointsExpired, 39);

  const groundEnough = allocateSideCasualties(targetStacks, { airPoints: 0, groundPoints: 40 });
  assert.equal(totalLostByCategory(groundEnough, 'helicopters'), 1);
  assert.equal(groundEnough.groundPointsSpent, 40);
  assert.equal(groundEnough.destructionLog[0].pointCost, 40);

  const airOnly = allocateSideCasualties(targetStacks, { airPoints: 40, groundPoints: 0 });
  assert.equal(totalLostByCategory(airOnly, 'helicopters'), 2);
});

test('granica gubitaka broji stvarni HELTH helikoptera, ne dvostruku cenu kopnene vatre', () => {
  const targetStacks = [createStack({ groupId: 1, category: 'helicopters', health: 20, quantity: 3 })];

  const result = allocateWithRoundCap(targetStacks, { airPoints: 0, groundPoints: 1000, healthLossCap: 40 });

  assert.equal(totalLostByCategory(result, 'helicopters'), 2);
  assert.equal(result.groundPointsSpent, 80);
});
