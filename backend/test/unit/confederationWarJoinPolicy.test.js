import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessSecessionMilitaryPressure,
  isProStrongConfederation,
  isSecessionThreat,
  resolveMemberWarJoin,
  SECESSION_DESIRE_MIN
} from '../../../shared/confederation/index.js';
import { resolveMilitaryDesire } from '../../../shared/government/militaryDesirePolicy.js';
import { resolveForceTarget } from '../../../shared/military/generalForceTarget.js';

test('pro jaku KF: bias >= 1 i desire < 60', () => {
  assert.equal(isProStrongConfederation({ powerBias: 1, independenceDesire: 59 }), true);
  assert.equal(isProStrongConfederation({ powerBias: 0, independenceDesire: 20 }), false);
  assert.equal(isProStrongConfederation({ powerBias: 20, independenceDesire: 60 }), false);
});

test('secession threat na desire >= 60', () => {
  assert.equal(isSecessionThreat({ independenceDesire: SECESSION_DESIRE_MIN }), true);
  assert.equal(isSecessionThreat({ independenceDesire: 59 }), false);
});

test('gradjanski rat: samo lojalne clanice ulaze', () => {
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 10, independenceDesire: 20 },
    warKind: 'civil'
  }).action, 'join');
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: -5, independenceDesire: 20 },
    warKind: 'civil'
  }).action, 'skip');
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 10, independenceDesire: 70 },
    warKind: 'civil'
  }).action, 'skip');
});

test('vanjski rat: join / skip / declare po desire', () => {
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 0, independenceDesire: 40 },
    warKind: 'external'
  }).action, 'join');
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 0, independenceDesire: 70 },
    warKind: 'external'
  }).action, 'skip');
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 0, independenceDesire: 90 },
    warKind: 'external'
  }).action, 'declare_independence');
});

test('rebel u gradjanskom ratu se preskace', () => {
  assert.equal(resolveMemberWarJoin({
    stance: { powerBias: 30, independenceDesire: 10 },
    warKind: 'civil',
    isRebel: true
  }).action, 'skip');
});

test('vojna utrka: prvo B (kombinovano) pa A (federalno)', () => {
  const members = [
    { stateId: 2, name: 'Separatist', powerBias: -10, independenceDesire: 80 },
    { stateId: 3, name: 'Loyal', powerBias: 20, independenceDesire: 10 }
  ];
  const behindBoth = assessSecessionMilitaryPressure({
    confederationStateId: 1,
    members,
    pointsByStateId: new Map([[1, 10], [2, 100], [3, 5]])
  });
  assert.equal(behindBoth.anyCombinedBehind, true);
  assert.equal(behindBoth.desireFactor, 1.65);
  assert.equal(behindBoth.forceTargetFactor, 1.55);

  const onlyFederal = assessSecessionMilitaryPressure({
    confederationStateId: 1,
    members,
    pointsByStateId: new Map([[1, 40], [2, 50], [3, 30]])
  });
  assert.equal(onlyFederal.anyCombinedBehind, false);
  assert.equal(onlyFederal.anyFederalBehind, true);
  assert.equal(onlyFederal.desireFactor, 1.35);
  assert.equal(onlyFederal.forceTargetFactor, 1.3);

  const ahead = assessSecessionMilitaryPressure({
    confederationStateId: 1,
    members,
    pointsByStateId: new Map([[1, 80], [2, 50], [3, 20]])
  });
  assert.equal(ahead.active, false);
  assert.equal(ahead.desireFactor, 1);
});

test('militaryDesire prima secessionDesireFactor izvan goalLean plafona', () => {
  const base = resolveMilitaryDesire({ fill: 1000, growth: 0, atWar: false, cap: 10000, surplus: 0 });
  const boosted = resolveMilitaryDesire({
    fill: 1000, growth: 0, atWar: false, cap: 10000, surplus: 0, secessionDesireFactor: 1.65
  });
  assert.ok(boosted.desired > base.desired);
  assert.equal(boosted.secessionBoosted, true);
});

test('forceTarget skalira missingUnits sa forceTargetFactor', () => {
  const world = {
    stateId: 1,
    ownStates: new Set([1]),
    cellCounts: new Map([[1, 400], [2, 400]]),
    stateArmyCount: 1,
    units: [
      { stateId: 1, strength: 10, personnel: 100, categories: {} },
      { stateId: 2, strength: 200, personnel: 2000, categories: {} }
    ]
  };
  const plain = resolveForceTarget(world);
  const boosted = resolveForceTarget(world, { forceTargetFactor: 1.55 });
  assert.ok(boosted.missingUnits >= plain.missingUnits);
  assert.equal(boosted.forceTargetFactor, 1.55);
});
