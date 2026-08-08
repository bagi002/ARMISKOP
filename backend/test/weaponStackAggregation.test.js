import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveStackMergeSignature } from '../src/repositories/simulationArmyStructureWriteHelpers.js';
import { resolveAggregatedDetailStacks } from '../../frontend/src/utils/holdingWeaponDetailsUi.js';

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
    attack: 6.527302180313646
  };

  const aggregatedStacks = resolveAggregatedDetailStacks([baseStack, almostIdenticalStack]);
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
    attack: baseStack.attack + 0.00001
  };

  assert.equal(resolveAggregatedDetailStacks([baseStack, differentStack]).length, 2);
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
    resolveStackMergeSignature(createRow(6.527302180313645)),
    resolveStackMergeSignature(createRow(6.527302180313646))
  );
});
