import assert from 'node:assert/strict';
import test from 'node:test';
import { planConfederation } from '../../../shared/government/index.js';
import { planMemberRightsDemand } from '../../../shared/confederation/rightsDemandPolicy.js';
import { normalizeMemberRules } from '../../../shared/confederation/memberRulesPolicy.js';
import {
  applyStanceDelta,
  deltaForRightsOutcome,
  normalizeMemberStance,
  resolveLeaveRelationFloor
} from '../../../shared/confederation/index.js';

const params = {
  joinConfederation: true,
  joinRelation: 60,
  contributionPercent: 10,
  leaveRelation: -20,
  leaveForKinState: true
};

test('niska zelja za nezavisnoscu ne proglasava ni zbog loseg odnosa ni zbog kin', () => {
  const decision = planConfederation({
    membership: {
      confederationId: 1,
      name: 'BiH',
      relation: -50,
      contributionPercent: 50,
      powerBias: 35,
      independenceDesire: 10
    },
    candidates: [],
    pendingJoin: false,
    kinStates: [{ stateId: 9, name: 'Srbija', relation: 80 }]
  }, params);
  assert.equal(decision.action, null);
  assert.match(decision.reason, /nisku želju|nezavisnošću/i);
});

test('teznja ka KF (pozitivan bias) ne napusta zbog kin-drzave', () => {
  const decision = planConfederation({
    membership: {
      name: 'FBiH',
      relation: 40,
      contributionPercent: 50,
      powerBias: 20,
      independenceDesire: 40
    },
    candidates: [],
    pendingJoin: false,
    kinStates: [{ stateId: 9, name: 'Kin', relation: 70 }]
  }, params);
  assert.equal(decision.action, null);
});

test('jaka teznja ka KF ne trazi nizi doprinos', () => {
  const demand = planMemberRightsDemand({
    membership: { name: 'FBiH', contributionPercent: 50, relation: -10 },
    rules: {
      unAllowed: false,
      armyAllowed: true,
      armyLimit: 500,
      powerBias: 35,
      independenceDesire: 10
    },
    desiredContributionPercent: 10
  });
  assert.equal(demand.action, null);
});

test('kontinuum i legacy enum daju isti izvedeni stav', () => {
  const fromEnum = normalizeMemberRules({
    unAllowed: false,
    armyAllowed: true,
    armyLimit: 500,
    powerFocus: 'confederation',
    independence: 'loyal'
  });
  assert.equal(fromEnum.rules.powerFocus, 'confederation');
  assert.equal(fromEnum.rules.independence, 'loyal');
  assert.equal(fromEnum.rules.powerBias, 25);
  assert.equal(fromEnum.rules.independenceDesire, 10);

  const continuous = normalizeMemberStance({ powerBias: -30, independenceDesire: 80 }).stance;
  assert.equal(continuous.powerFocus, 'republic');
  assert.equal(continuous.independence, 'separatist');
});

test('odbijanje prava povecava zelju za nezavisnoscu', () => {
  const delta = deltaForRightsOutcome({ accepted: false });
  const result = applyStanceDelta({ powerBias: 0, independenceDesire: 40 }, delta);
  assert.ok(result.after.independenceDesire > 40);
  assert.ok(result.after.powerBias < 0);
});

test('prag napustanja raste sa zeljom za nezavisnoscu', () => {
  assert.equal(resolveLeaveRelationFloor(10, -20), null);
  assert.equal(resolveLeaveRelationFloor(40, -20), -20);
  assert.ok(resolveLeaveRelationFloor(80, -20) > -20);
});
