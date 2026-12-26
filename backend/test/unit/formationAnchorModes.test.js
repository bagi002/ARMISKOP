import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSimulationMapModel } from '../../../frontend/src/utils/simulationMapViewUi.js';

// Polozaj formacije koristi stvarnu kontrolu celija u svim modovima mape (REQ-SW-924): u modu
// konfederacija owners nosi kljuc konfederacije, a holderKeys i dalje drzavu.
test('holderKeys nosi drzavu koja kontrolise celiju i u modu konfederacija', () => {
  const landCells = [0, 1, 2, 3];
  const map = { cols: 4, rows: 2, landCells, holders: [1, 1, 2, 2], officials: [1, 1, 1, 2] };
  const states = [{ id: 1, confederationId: 9 }, { id: 2, confederationId: 9 }, { id: 9, confederationId: null }];
  const build = (mode) => buildSimulationMapModel({ map, states, battles: [], mode });
  assert.deepEqual(build('confederations').owners, ['9', '9', '9', '9']);
  assert.deepEqual(build('confederations').holderKeys, ['1', '1', '2', '2']);
  assert.deepEqual(build('states').holderKeys, ['1', '1', '2', '2']);
});
