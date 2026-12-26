import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeMemberBudgets } from '../../src/services/simulationStatePayload.js';

test('PATCH konfederacije: prazan memberBudgets ne brise clanstvo (REQ-SW-546)', () => {
  assert.equal(normalizeMemberBudgets(undefined, { optionalSkip: true }), null);
  assert.equal(normalizeMemberBudgets(null, { optionalSkip: true }), null);
  assert.equal(normalizeMemberBudgets([], { optionalSkip: true }), null);
  assert.deepEqual(
    normalizeMemberBudgets([{ stateId: 5, contributionPercent: 10 }], { optionalSkip: true }),
    [{ stateId: 5, contributionPercent: 10 }]
  );
});
