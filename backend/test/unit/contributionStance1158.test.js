import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStanceDelta, deltaForContributionChange } from '../../../shared/confederation/index.js';

const START = { powerBias: 0, independenceDesire: 50 };

function walk(percents) {
  const { powerBias, independenceDesire } = percents.slice(1).reduce(
    (stance, percent, index) => applyStanceDelta(stance, deltaForContributionChange(percents[index], percent) ?? {}).after,
    START
  );
  return { powerBias, independenceDesire };
}

test('deset smanjenja po jedan poen pomjera stav kao jedno od deset (#1158)', () => {
  const steps = walk([40, 39, 38, 37, 36, 35, 34, 33, 32, 31, 30]);
  assert.deepEqual(steps, walk([40, 30]));
  assert.deepEqual(steps, { powerBias: 3, independenceDesire: 48 });
});

test('veće podizanje doprinosa košta više od malog (#1158)', () => {
  const small = walk([20, 21]);
  const big = walk([20, 50]);
  assert.ok(big.independenceDesire - START.independenceDesire > small.independenceDesire - START.independenceDesire);
  assert.deepEqual(big, { powerBias: -9, independenceDesire: 56 });
});

test('podizanje i vraćanje doprinosa ne ostavlja trag u stavu (#1158)', () => {
  assert.deepEqual(walk([33, 47, 12, 33]), START);
  assert.equal(deltaForContributionChange(25, 25), null);
  assert.equal(deltaForContributionChange(undefined, 25), null);
});
