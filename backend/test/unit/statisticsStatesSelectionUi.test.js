import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSavedStateIds, readSavedStateIds, resolveSavedSelection, writeSavedStateIds
} from '../../../frontend/src/utils/statisticsStatesSelectionUi.js';

const memory = new Map();

function installStorage() {
  memory.clear();
  globalThis.localStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => { memory.delete(key); }
  };
}

test('REQ-SW-714: cuva i vraca izbor drzava po partiji', () => {
  installStorage();
  writeSavedStateIds(253, [1158, 1159, 1158, 'x', -1]);
  assert.deepEqual(readSavedStateIds(253), [1158, 1159]);
  assert.equal(readSavedStateIds(999), null);
  clearSavedStateIds(253);
  assert.equal(readSavedStateIds(253), null);
});

test('REQ-SW-714: resolveSavedSelection odbacuje nestale drzave', () => {
  installStorage();
  writeSavedStateIds(10, [1, 2, 99]);
  const ids = resolveSavedSelection([{ id: 1 }, { id: 3 }], 10);
  assert.deepEqual(ids, [1]);
  assert.equal(resolveSavedSelection([{ id: 5 }], 10), null);
});
