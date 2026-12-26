import assert from 'node:assert/strict';
import test from 'node:test';
import { computeNiceTicks, formatAxisTick, isPercentUnit } from '../../../frontend/src/utils/statisticsAxisUi.js';

function isNiceStep(step) {
  assert.ok(Number.isFinite(step) && step > 0, `korak mora biti pozitivan broj: ${step}`);
  const exponent = Math.floor(Math.log10(step));
  const normalized = step / (10 ** exponent);
  const rounded = Math.round(normalized * 1e6) / 1e6;
  assert.ok(
    Math.abs(rounded - 1) < 1e-6 || Math.abs(rounded - 2) < 1e-6 || Math.abs(rounded - 5) < 1e-6,
    `korak ${step} nije oblika 1, 2 ili 5 × 10^k (normalizovano: ${normalized})`
  );
}

function assertValidScale(scale, rawMin, rawMax) {
  isNiceStep(scale.step);
  assert.ok(scale.min <= rawMin, `min ${scale.min} mora biti <= ${rawMin}`);
  assert.ok(scale.max >= rawMax, `max ${scale.max} mora biti >= ${rawMax}`);
  assert.ok(scale.max > scale.min, 'max mora biti strogo veći od min');
  assert.ok(scale.ticks.length >= 3 && scale.ticks.length <= 7, `očekivano 3–7 oznaka, dobijeno ${scale.ticks.length}`);
  assert.equal(scale.ticks[0], scale.min);
  assert.equal(scale.ticks.at(-1), scale.max);
  for (let index = 1; index < scale.ticks.length; index += 1) {
    assert.ok(scale.ticks[index] > scale.ticks[index - 1], 'oznake moraju strogo rasti');
    const diff = scale.ticks[index] - scale.ticks[index - 1];
    assert.ok(Math.abs(diff - scale.step) <= Math.max(1e-9, scale.step * 1e-6), `razmak ${diff} != ${scale.step}`);
  }
}

test('computeNiceTicks pokriva obavezne raspone 0–7, 0–9.000, −40–60 i 0–12.000.000', () => {
  const small = computeNiceTicks(0, 7);
  assertValidScale(small, 0, 7);
  assert.deepEqual(small.ticks, [0, 2, 4, 6, 8]);
  assert.equal(small.step, 2);

  const thousands = computeNiceTicks(0, 9000);
  assertValidScale(thousands, 0, 9000);
  assert.deepEqual(thousands.ticks, [0, 2000, 4000, 6000, 8000, 10000]);
  assert.equal(thousands.step, 2000);

  const signed = computeNiceTicks(-40, 60);
  assertValidScale(signed, -40, 60);
  assert.deepEqual(signed.ticks, [-40, -20, 0, 20, 40, 60]);
  assert.equal(signed.step, 20);

  const millions = computeNiceTicks(0, 12000000);
  assertValidScale(millions, 0, 12000000);
  assert.deepEqual(millions.ticks, [0, 2000000, 4000000, 6000000, 8000000, 10000000, 12000000]);
  assert.equal(millions.step, 2000000);
});

test('computeNiceTicks obrađuje problem iz ticketa, negativne, male i konstantne raspone', () => {
  const issueCase = computeNiceTicks(0, 8767);
  assertValidScale(issueCase, 0, 8767);
  assert.deepEqual(issueCase.ticks, [0, 2000, 4000, 6000, 8000, 10000]);

  const allNegative = computeNiceTicks(-120, -20);
  assertValidScale(allNegative, -120, -20);
  assert.ok(allNegative.ticks.includes(-120) && allNegative.ticks.includes(-20));

  const negativeToZero = computeNiceTicks(-8, 0);
  assertValidScale(negativeToZero, -8, 0);
  assert.deepEqual(negativeToZero.ticks, [-8, -6, -4, -2, 0]);

  const percent = computeNiceTicks(0, 100);
  assertValidScale(percent, 0, 100);
  assert.deepEqual(percent.ticks, [0, 20, 40, 60, 80, 100]);

  const tiny = computeNiceTicks(0, 0.3);
  assertValidScale(tiny, 0, 0.3);
  assert.equal(tiny.step, 0.05);

  const unitRange = computeNiceTicks(0, 1);
  assertValidScale(unitRange, 0, 1);
  assert.deepEqual(unitRange.ticks, [0, 0.2, 0.4, 0.6, 0.8, 1]);

  const zeroConst = computeNiceTicks(0, 0);
  isNiceStep(zeroConst.step);
  assert.ok(zeroConst.min <= 0 && zeroConst.max >= 0 && zeroConst.max > zeroConst.min);

  const positiveConst = computeNiceTicks(5, 5);
  isNiceStep(positiveConst.step);
  assert.ok(positiveConst.min <= 5 && positiveConst.max >= 5 && positiveConst.max > positiveConst.min);

  const reversed = computeNiceTicks(60, -40);
  assert.deepEqual(reversed.ticks, [-40, -20, 0, 20, 40, 60]);
});

test('formatAxisTick skraćuje velike vrijednosti i formatira procente i decimale na srpskom', () => {
  assert.equal(formatAxisTick(0), '0');
  assert.equal(formatAxisTick(-0), '0');
  assert.equal(formatAxisTick(2000, { step: 2000 }), '2.000');
  assert.equal(formatAxisTick(10000, { step: 2000 }), '10.000');
  assert.equal(formatAxisTick(-40, { step: 20 }), '-40');
  assert.equal(formatAxisTick(2500000), '2,5 mil.');
  assert.equal(formatAxisTick(-2500000), '-2,5 mil.');
  assert.equal(formatAxisTick(12000000, { step: 2000000 }), '12 mil.');
  assert.equal(formatAxisTick(1250000000), '1,25 mlrd.');
  assert.equal(formatAxisTick(0.2, { step: 0.2 }), '0,2');
  assert.equal(formatAxisTick(0.15, { step: 0.05 }), '0,15');

  assert.equal(isPercentUnit('% stanovnika'), true);
  assert.equal(isPercentUnit('% BDP-a'), true);
  assert.equal(isPercentUnit('EUR'), false);
  assert.equal(formatAxisTick(0, { step: 20, unit: '% stanovnika' }), '0%');
  assert.equal(formatAxisTick(40, { step: 20, unit: '% stanovnika' }), '40%');
  assert.equal(formatAxisTick(1.5, { step: 0.5, unit: '% BDP-a' }), '1,5%');
  assert.equal(formatAxisTick(20, { step: 20, isPercent: true }), '20%');
  assert.equal(formatAxisTick(-0, { step: 1, isPercent: true }), '0%');
  assert.equal(formatAxisTick(NaN), '—');
});
