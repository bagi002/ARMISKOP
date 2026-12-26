import assert from 'node:assert/strict';
import test from 'node:test';
import { applyConfederationCapital } from '../../src/models/confederationCapitalModel.js';

const cities = [
  { id: 1, population: 300, isCapital: true, isOccupied: false },
  { id: 2, population: 900, isCapital: true, isOccupied: false },
  { id: 3, population: 2000, isCapital: false, isOccupied: false },
  { id: 4, population: 500, isCapital: true, isOccupied: true }
];

function capitalIds(result) {
  return result.filter((city) => city.isCapital).map((city) => city.id);
}

test('konfederacija ima tacno jedan glavni grad, a glavni gradovi republika ostaju oznaceni', () => {
  const result = applyConfederationCapital(cities, 1);
  assert.deepEqual(capitalIds(result), [1]);
  assert.deepEqual(result.filter((city) => city.isMemberCapital).map((city) => city.id), [1, 2, 4]);
});

test('bez sacuvanog grada bira se najveci neokupirani glavni grad republike', () => {
  assert.deepEqual(capitalIds(applyConfederationCapital(cities, null)), [2]);
});

test('okupiran ili tudji sacuvani grad se zamenjuje', () => {
  assert.deepEqual(capitalIds(applyConfederationCapital(cities, 4)), [2]);
  assert.deepEqual(capitalIds(applyConfederationCapital(cities, 99)), [2]);
});
