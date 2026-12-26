import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteStatePreset, isPresetActive, readStatePresets, resolvePresetStateIds, saveStatePreset
} from '../../../frontend/src/utils/statisticsStatesPresetsUi.js';

const memory = new Map();

function installStorage() {
  memory.clear();
  globalThis.localStorage = {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => { memory.delete(key); }
  };
}

test('REQ-SW-716: čuva više imenovanih konfiguracija po partiji', () => {
  installStorage();
  const first = saveStatePreset(253, 'Republike SFRJ', [1156, 1157, 1158]);
  assert.equal(first.error, null);
  assert.equal(first.preset.name, 'Republike SFRJ');
  const second = saveStatePreset(253, 'SFRJ + susjedi', [1155, 1162, 1165, 1166]);
  assert.equal(second.error, null);
  assert.equal(readStatePresets(253).length, 2);
  assert.equal(readStatePresets(999).length, 0);
});

test('REQ-SW-716: odbija prazno ime / duplikat / nestale države', () => {
  installStorage();
  assert.ok(saveStatePreset(1, '  ', [1]).error);
  saveStatePreset(1, 'A', [1, 2]);
  assert.match(saveStatePreset(1, 'a', [3]).error, /već postoji/i);
  const preset = readStatePresets(1)[0];
  assert.deepEqual(resolvePresetStateIds([{ id: 2 }, { id: 9 }], preset), [2]);
  assert.equal(resolvePresetStateIds([{ id: 9 }], preset), null);
  deleteStatePreset(1, preset.id);
  assert.equal(readStatePresets(1).length, 0);
});

test('REQ-SW-716: cip konfiguracije je označen samo kada izbor ima tacno njene države', () => {
  const preset = { id: 'p1', name: 'Republike', stateIds: [3, 1, 2] };
  assert.equal(isPresetActive([1, 2, 3], preset), true);
  assert.equal(isPresetActive([1, 2], preset), false);
  assert.equal(isPresetActive([1, 2, 3, 4], preset), false);
  assert.equal(isPresetActive([], { stateIds: [] }), false);
});
