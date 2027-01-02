import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceTechnology, chooseBranches, resolvePointsForLevel, resolveResearchPoints, resolveResearchersToKeep,
  resolveScienceCenterLevel, resolveScienceCenterXpRoom, resolveTechnologyFactor, resolveTechnologyLevel,
  resolveTechnologyThreshold, resolveNeededProfessionWeights
} from '../../../shared/science/index.js';
import { resolveCityIncome } from '../../../shared/economy/employmentPolicy.js';

test('do nivoa 8 prag je 250·n·(n+1)·√(stanovnika ÷ 600.000)', () => {
  assert.equal(resolveTechnologyThreshold(1, 600000), 500);
  assert.equal(resolveTechnologyThreshold(8, 600000), 18000);
  assert.equal(resolveTechnologyThreshold(4, 2400000), 10000);
});

test('od nivoa 8 svaki sljedeći korak je još 35 % skuplji', () => {
  const step = (level) => resolveTechnologyThreshold(level, 600000) - resolveTechnologyThreshold(level - 1, 600000);
  assert.ok(Math.abs(step(9) - 500 * 9 * 1.35) < 1e-6);
  assert.ok(Math.abs(step(10) - 500 * 10 * 1.35 ** 2) < 1e-6);
});

test('istraživači nivoa 6 potrebni samo za čuvanje nivoa u državi od 900.000', () => {
  assert.deepEqual([6, 8, 10, 12, 14].map((level) => resolveResearchersToKeep(level, 900000)), [34, 58, 107, 213, 442]);
});

test('znanje zastarijeva 1 % po potezu, a ko zaostaje uči 30 % brže po nivou razlike', () => {
  const idle = advanceTechnology({ points: 1000, population: 600000 });
  assert.equal(idle.points, 990);
  const behind = advanceTechnology({ points: 0, research: 100, population: 600000, bestLevel: 2 });
  assert.equal(behind.gained, 160);
});

test('nivo se pri prenosu čuva i za drugo stanovništvo', () => {
  for (const level of [1, 5, 8, 11]) {
    for (const population of [83000, 600000, 1500000]) {
      assert.equal(resolveTechnologyLevel(resolvePointsForLevel(level, population), population), level);
    }
  }
});

test('industrija diže profit fabrika 3,5 % po nivou', () => {
  const factory = { level: 2 };
  const base = resolveCityIncome(100000, [factory]).factoryIncome;
  const boosted = resolveCityIncome(100000, [{ ...factory, technologyFactor: resolveTechnologyFactor('industry', 3) }]).factoryIncome;
  assert.ok(Math.abs(boosted - base * 1.105) < 1e-6);
});

test('centar ne prelazi nivo univerziteta, a istraživač daje nivo^0,75 poena', () => {
  assert.equal(resolveScienceCenterLevel(10000, 3), 3);
  assert.equal(resolveScienceCenterXpRoom(0, 1), 99);
  assert.equal(resolveScienceCenterXpRoom(500, 1), 0);
  assert.ok(Math.abs(resolveResearchPoints(16) - 8) < 1e-9);
  assert.ok(Math.abs(resolveResearchPoints(16, 0.6) - 4.8) < 1e-9);
});

test('premijer ne bira granu koja ne donosi ništa, a na plafonu prelazi na drugu', () => {
  const centers = [{ id: 1, branch: 'computing', research: 20 }];
  const population = 600000;
  assert.equal(chooseBranches({ centers, population, bases: { industry: 100000, computing: 0 } }).get(1), 'industry');
  const high = { industry: resolvePointsForLevel(13, population) };
  assert.equal(chooseBranches({
    centers: [{ id: 1, branch: 'industry', research: 20 }], population, technology: high, bases: { industry: 100000, computing: 100000 }
  }).get(1), 'computing');
});

test('usmjerenje na struke: najtraženija dobija 10, a bez manjka se ne mijenja', () => {
  assert.equal(resolveNeededProfessionWeights({ free: { industry: 3 }, waiting: { industry: 3 } }), null);
  const weights = resolveNeededProfessionWeights({ free: { industry: 6, computing: 3 }, waiting: {} });
  assert.deepEqual([weights.industry, weights.computing, weights.medicine], [10, 6, 1]);
});
