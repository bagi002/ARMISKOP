import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FORMATION_POINTS_WEIGHT,
  RESERVE_POINTS_WEIGHT,
  resolveArmyZonePointsWeight
} from '../../../shared/weapons/weaponPoints.js';

const sumWeighted = (stacks) => stacks.reduce(
  (sum, stack) => sum + stack.totalPoints * resolveArmyZonePointsWeight(stack.zone),
  0
);

test('težine poena po zonama odgovaraju armyPointsSql pravilu (#926)', () => {
  assert.equal(resolveArmyZonePointsWeight('active'), 1);
  assert.equal(resolveArmyZonePointsWeight('formation'), FORMATION_POINTS_WEIGHT);
  assert.equal(resolveArmyZonePointsWeight('reserve'), RESERVE_POINTS_WEIGHT);
  assert.equal(resolveArmyZonePointsWeight(null), 1);
});

test('država sa jednom vojskom: Pregled i dosije vojske daju isti zbir bez Rezerve (#926)', () => {
  const singleArmyStacks = [
    { totalPoints: 1000, zone: 'active' },
    { totalPoints: 500, zone: 'formation' },
    { totalPoints: 700, zone: 'reserve' }
  ];
  const expected = 1000 + 500 * FORMATION_POINTS_WEIGHT + 700 * RESERVE_POINTS_WEIGHT;
  assert.equal(sumWeighted(singleArmyStacks), expected);
  assert.equal(singleArmyStacks.reduce((sum, s) => sum + s.totalPoints, 0), 2200);
});

test('država sa više vojski: zbir dosijea svih vojski jednak je Pregledu (#926)', () => {
  const army1 = [
    { totalPoints: 800, zone: 'active' },
    { totalPoints: 400, zone: 'reserve' }
  ];
  const army2 = [
    { totalPoints: 600, zone: 'active' },
    { totalPoints: 300, zone: 'formation' },
    { totalPoints: 200, zone: 'reserve' }
  ];
  const stateOverview = sumWeighted([...army1, ...army2]);
  const dossierSum = sumWeighted(army1) + sumWeighted(army2);
  assert.equal(dossierSum, stateOverview);
  assert.equal(stateOverview, 800 + 600 + 300 * FORMATION_POINTS_WEIGHT);
});
