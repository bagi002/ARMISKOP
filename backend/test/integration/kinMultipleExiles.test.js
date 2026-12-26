import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveHostBlocker } from '../../src/services/kinSupport/kinSupportContext.js';

// Issue #272: jedna vlada u egzilu po drzavi dijaspore, a vise vlada za razlicite drzave.
test('druga vlada u egzilu je dozvoljena za drugu drzavu, a ne za istu', () => {
  const situation = {
    foundBlocker: null,
    movementByHost: new Map([[5, { id: 90, name: 'Republika Srpska' }]])
  };
  assert.equal(resolveHostBlocker(situation, 7), null);
  assert.match(resolveHostBlocker(situation, 5), /Republika Srpska za ovu državu/);
  assert.equal(resolveHostBlocker({ ...situation, foundBlocker: 'Vlada u egzilu ne osniva drugu vladu u egzilu.' }, 7),
    'Vlada u egzilu ne osniva drugu vladu u egzilu.');
});
