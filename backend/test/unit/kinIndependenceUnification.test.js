import assert from 'node:assert/strict';
import test from 'node:test';
import { planConfederation } from '../../../shared/government/index.js';
import { resolveUnificationBlocker, UNIFICATION_MIN_RELATION } from '../../../shared/diplomacy/index.js';

// Clanica KF + kin-drzava iste nacije → nezavisnost, pa ujedinjenje (REQ-SW-645).

const params = {
  joinConfederation: true,
  joinRelation: 60,
  contributionPercent: 10,
  leaveRelation: -20,
  leaveForKinState: true
};

test('clanica tezi nezavisnosti kada postoji samostalna drzava iste nacije', () => {
  const decision = planConfederation({
    membership: { confederationId: 1, name: 'FNRJ', relation: 40, contributionPercent: 15 },
    candidates: [],
    pendingJoin: false,
    kinStates: [{ stateId: 9, name: 'Srbija', relation: 55 }]
  }, params);
  assert.equal(decision.action, 'declare_independence');
  assert.match(decision.reason, /Srbija/);
  assert.match(decision.reason, /ujedinjenja/);
});

test('los odnos sa KF ima prednost nad kin-drzavom', () => {
  const decision = planConfederation({
    membership: { confederationId: 1, name: 'FNRJ', relation: -50, contributionPercent: 15 },
    candidates: [],
    pendingJoin: false,
    kinStates: [{ stateId: 9, name: 'Srbija', relation: 80 }]
  }, params);
  assert.equal(decision.action, 'declare_independence');
  assert.match(decision.reason, /odnos/);
  assert.doesNotMatch(decision.reason, /ujedinjenja/);
});

test('leaveForKinState=false ne pali nezavisnost zbog kin-drzave', () => {
  const decision = planConfederation({
    membership: { confederationId: 1, name: 'FNRJ', relation: 40, contributionPercent: 15 },
    candidates: [],
    pendingJoin: false,
    kinStates: [{ stateId: 9, name: 'Srbija', relation: 55 }]
  }, { ...params, leaveForKinState: false });
  assert.equal(decision.action, null);
});

test('ujedinjenje blokira clanicu dok ne stekne nezavisnost', () => {
  const blocker = resolveUnificationBlocker({
    host: { id: 1, nationalityId: 5, territoryKm2: 100, confederationId: null },
    absorbed: { id: 2, nationalityId: 5, territoryKm2: 50, confederationId: 9 },
    relation: UNIFICATION_MIN_RELATION,
    atWar: false
  });
  assert.match(blocker, /nezavisnost prije ujedinjenja/);
});
