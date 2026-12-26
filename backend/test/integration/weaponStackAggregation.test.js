import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveDuplicateStackMergePlan } from '../../src/models/armyWeaponStackMergeModel.js';
import { resolveStackMergeSignature } from '../../src/repositories/simulationArmyStructureWriteHelpers.js';
import { resolveAggregatedDetailStacks } from '../../../frontend/src/utils/holdingWeaponDetailsUi.js';

const baseStack = {
  id: 727,
  groupId: 125,
  name: 'BTR-55',
  category: 'armored_vehicles',
  categoryLabel: 'Oklopna vozila',
  attack: 6.527302180313645,
  defense: 8.485492834407735,
  health: 10.44368348850183,
  price: 2357.55,
  quantity: 10,
  purchaseYear: 1953,
  modernizationLevel: 3
};

test('objedinjuje stackove koji se razlikuju samo po floating-point ostatku', () => {
  const almostIdenticalStack = {
    ...baseStack,
    id: 733,
    attack: 57.566814144,
    defense: 63.323495558,
    health: 96.712247762
  };
  const stackWithDifferentCalculationPath = {
    ...baseStack,
    attack: 57.5668141446,
    defense: 63.32349555924999,
    health: 96.7122477627
  };

  const aggregatedStacks = resolveAggregatedDetailStacks([stackWithDifferentCalculationPath, almostIdenticalStack]);
  const [aggregatedStack] = aggregatedStacks;

  assert.equal(aggregatedStacks.length, 1);
  assert.equal(aggregatedStack.quantity, 20);
  assert.equal(aggregatedStack.isHoldingAggregated, true);
  assert.deepEqual(aggregatedStack.sourceStacks.map((stack) => stack.id), [727, 733]);
});

test('ne objedinjuje stackove sa stvarno razlicitim karakteristikama', () => {
  const differentStack = {
    ...baseStack,
    id: 734,
    attack: baseStack.attack + 5.01
  };

  assert.equal(resolveAggregatedDetailStacks([baseStack, differentStack]).length, 2);
});

test('u prikazu objedinjuje stackove kada su karakteristike unutar plus-minus 5 i godina unutar plus-minus 1', () => {
  const nearbyStack = {
    ...baseStack,
    id: 735,
    attack: baseStack.attack + 5,
    defense: baseStack.defense - 4.75,
    health: baseStack.health + 2.5,
    purchaseYear: baseStack.purchaseYear + 1
  };

  const [aggregatedStack] = resolveAggregatedDetailStacks([baseStack, nearbyStack]);

  assert.equal(aggregatedStack.quantity, 20);
  assert.equal(aggregatedStack.sourceStacks.length, 2);
  assert.equal(aggregatedStack.purchaseYearLabel, '1953-1954');
});

test('objedinjen red prikazuje stanje kao prosek izvornih stackova ponderisan kolicinom', () => {
  const [aggregatedStack] = resolveAggregatedDetailStacks([
    { ...baseStack, quantity: 30, conditionPercent: 90 },
    { ...baseStack, id: 737, quantity: 10, conditionPercent: 70 }
  ]);

  assert.equal(aggregatedStack.isHoldingAggregated, true);
  assert.equal(aggregatedStack.conditionPercent, 85);
});

test('u prikazu ne objedinjuje stackove kada se godina razlikuje za vise od 1', () => {
  const laterStack = {
    ...baseStack,
    id: 736,
    purchaseYear: baseStack.purchaseYear + 2
  };

  assert.equal(resolveAggregatedDetailStacks([baseStack, laterStack]).length, 2);
});

test('backend merge potpis koristi istu kanonsku numericku preciznost', () => {
  const createRow = (attack) => ({
    market_weapon_id: 86,
    name: 'BTR-55',
    category: 'armored_vehicles',
    attack,
    defense: baseStack.defense,
    health: baseStack.health,
    price: baseStack.price,
    purchase_year: baseStack.purchaseYear,
    modernization_level: baseStack.modernizationLevel
  });

  assert.deepEqual(
    resolveStackMergeSignature(createRow(57.5668141446)),
    resolveStackMergeSignature(createRow(57.566814144))
  );
});

test('plan popravke sabira kolicinu u najstariji fizicki stack', () => {
  const createStoredRow = (id, quantity, attack) => ({
    id,
    simulation_id: 9,
    army_id: 25,
    group_id: 162,
    market_weapon_id: 182,
    name: 'Serman B',
    category: 'tanks',
    attack,
    defense: 63.32349555924999,
    health: 96.7122477627,
    price: 9288.939179471,
    quantity,
    purchase_year: 1955,
    modernization_level: 3
  });

  const [repairItem] = resolveDuplicateStackMergePlan([
    createStoredRow(1618, 20, 57.566814144),
    createStoredRow(1615, 20, 57.5668141446)
  ]);

  assert.equal(repairItem.keeperId, 1615);
  assert.deepEqual(repairItem.duplicateIds, [1618]);
  assert.equal(repairItem.quantity, 40);
});
