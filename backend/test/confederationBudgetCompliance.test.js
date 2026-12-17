import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_COMPLIANCE_RESULT, buildBudgetRequest, countBudgetRequestMisses, describeBudgetRequest, evaluateBudgetCompliance,
  normalizeRequestPots, recommendEducation, resolveBudgetMissPenalty
} from '../../shared/confederation/index.js';

// Issue #345: rucni zahtjevi, preporuka za obrazovanje, provjera ispunjenja i niz oglusivanja (REQ-SW-873..877).
const shares = (overrides = {}) => ({ military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15, ...overrides });
const pots = ['infrastructure', 'industry'];
const factors = { infrastructure: 1.4, industry: 1.4, military: 0.85 };

test('ispunjenje: rast bar 1 poen po kasi ili ciljni nivo; manji rast je djelimican, bez rasta neispunjen', () => {
  const base = { pots, factors, baselineShares: shares() };
  assert.equal(evaluateBudgetCompliance({ ...base, currentShares: shares({ infrastructure: 17 }) }).result, BUDGET_COMPLIANCE_RESULT.FULFILLED);
  assert.equal(evaluateBudgetCompliance({ ...base, currentShares: shares({ infrastructure: 16 }) }).result, BUDGET_COMPLIANCE_RESULT.PARTIAL);
  const none = evaluateBudgetCompliance({ ...base, currentShares: shares({ infrastructure: 14 }) });
  assert.equal(none.result, BUDGET_COMPLIANCE_RESULT.UNFULFILLED);
  assert.deepEqual([none.baseline, none.current, none.delta, none.required, none.target], [35, 34, -1, 2, 49]);
  // Republika koja vec ulaze iznad ciljnog nivoa (15 x 1.4 + 20 x 1.4 = 49%) ispunjava i bez daljeg rasta.
  const high = shares({ infrastructure: 25, industry: 25, military: 20 });
  assert.equal(evaluateBudgetCompliance({ pots, factors, baselineShares: high, currentShares: high }).result, BUDGET_COMPLIANCE_RESULT.FULFILLED);
});

test('niz oglusivanja: odbijen/istekao ili neispunjen zahtjev se broji, ispunjen prekida niz', () => {
  const miss = { status: 'rejected', payload: {} };
  const expired = { status: 'expired', payload: {} };
  const unfulfilled = { status: 'confirmed', payload: { compliance: { result: 'unfulfilled' } } };
  const fulfilled = { status: 'confirmed', payload: { compliance: { result: 'fulfilled' } } };
  const unchecked = { status: 'confirmed', payload: {} };
  assert.equal(countBudgetRequestMisses([]), 0);
  assert.equal(countBudgetRequestMisses([miss, expired, unchecked, unfulfilled]), 3);
  assert.equal(countBudgetRequestMisses([miss, fulfilled, unfulfilled]), 1);
  assert.deepEqual([0, 1, 2, 3, 5].map((misses) => resolveBudgetMissPenalty(-3, misses)), [-3, -5, -7, -9, -9]);
  assert.deepEqual([0, 1, 3].map((misses) => resolveBudgetMissPenalty(-4, misses)), [-4, -6, -10]);
});

test('preporuka za obrazovanje zavisi od upravljanja univerzitetima i od toga ima li republika univerzitet', () => {
  assert.deepEqual(
    ['autonomous', 'guided', 'federal'].map((control) => recommendEducation({ universityControl: control, universityCount: 2 }))
      .map(({ recommended, boost }) => [recommended, boost]),
    [[true, 0.6], [true, 0.4], [false, 0.2]]
  );
  const firstUniversity = recommendEducation({ universityControl: 'federal', universityCount: 0 });
  assert.deepEqual([firstUniversity.recommended, firstUniversity.boost], [true, 0.4]);
  assert.match(firstUniversity.note, /prvi univerzitet/);
  assert.match(recommendEducation({ universityControl: 'guided', universityCount: 3, kfPaidUniversities: 1 }).note, /1 odrzava KF/);
});

test('zahtjev sa preporukom ukljucuje obrazovanje; rucni izbor kasa se provjerava', () => {
  const base = { confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'Republika', contributionPercent: 50, turnNumber: 8, cycleTurns: 4 };
  const recommended = buildBudgetRequest({ ...base, education: recommendEducation({ universityControl: 'autonomous', universityCount: 1 }) });
  assert.deepEqual(recommended.pots, ['infrastructure', 'industry', 'education']);
  assert.deepEqual(recommended.factors, { infrastructure: 1.4, industry: 1.4, education: 1.3, military: 0.85 });
  assert.match(describeBudgetRequest(recommended), /obrazovanje i univerzitete/);
  const federal = buildBudgetRequest({ ...base, education: recommendEducation({ universityControl: 'federal', universityCount: 1 }) });
  assert.deepEqual(federal.pots, ['infrastructure', 'industry']);
  const manual = buildBudgetRequest({ ...base, pots: ['education'], education: recommendEducation({ universityControl: 'federal', universityCount: 1 }) });
  assert.deepEqual(manual.factors, { education: 1.1, military: 0.85 });
  assert.deepEqual(normalizeRequestPots(['education', 'infrastructure']).pots, ['infrastructure', 'education']);
  assert.ok(normalizeRequestPots([]).error);
  assert.ok(normalizeRequestPots(['military']).error);
});
