import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeEmployedKinds, summarizeOpenSeats } from '../../src/services/education/engineerOpenings.js';

// REQ-SW-1747: zaposleni po vrsti mjesta i slobodna mjesta države.
const engineer = (factoryId, workplaceType = null, workplaceId = null) => ({ factoryId, workplaceType, workplaceId });
const place = (type, id, extra = {}) => ({ type, key: `${type}:${id}`, stateId: 1, capacity: 3, isOccupied: false, ...extra });

test('zaposleni se dijele na fabrike, centre i razvojne kompanije', () => {
  const engineers = [engineer(4), engineer(4), engineer(null, 'science', 1), engineer(null, 'development', 2), engineer(null)];
  assert.deepEqual(summarizeEmployedKinds(engineers), { factory: 2, science: 1, development: 1 });
});

test('slobodna mjesta su samo svoja i neokupirana, a popunjeno preko limita ne ide u minus', () => {
  const places = [
    place('factory', 4, { capacity: 1 }), place('factory', 5), place('science', 1), place('development', 2, { isOccupied: true }),
    place('development', 3, { stateId: 9 })
  ];
  const employed = [engineer(4), engineer(4), engineer(null, 'science', 1)];
  assert.deepEqual(summarizeOpenSeats(places, employed, new Set([1])), { factory: 3, science: 2, development: 0 });
});
