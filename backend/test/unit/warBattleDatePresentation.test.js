import assert from 'node:assert/strict';
import test from 'node:test';
import { formatWarDateAfterMonths } from '../../../frontend/src/utils/simulationWarsUi.js';

test('datum isteka hladjenja prelazi godinu bez prikaza internog poteza', () => {
  assert.equal(formatWarDateAfterMonths(1977, 10, 3), 'Januar 1978.');
  assert.equal(formatWarDateAfterMonths(1978, 1, 6), 'Jul 1978.');
});

test('nepotpun datum ima stabilan fallback', () => {
  assert.equal(formatWarDateAfterMonths(null, 1, 3), 'Nije zabilježeno');
  assert.equal(formatWarDateAfterMonths(1978, 13, 3), 'Nije zabilježeno');
});
