import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGET_COMPLIANCE_RESULT, MAX_RECOMMENDATION_NOTE, buildBudgetRequest, buildRecommendationRows,
  describeBudgetRequest, evaluateBudgetCompliance, normalizeRecommendationNote, normalizeRequestPots,
  recommendEducation, resolveKfCuts, resolveRecommendedShares, resolveTargetFactors
} from '../../../shared/confederation/index.js';

// Issue #345/#351: rucne preporuke, preporuka za obrazovanje i provjera da li republika slijedi preporuku (REQ-SW-873..879).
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

test('preporuka: KF javlja svoja smanjenja i preporucuje raspodjelu sa zbirom 100% (#351)', () => {
  const cuts = resolveKfCuts({ contributionPercent: 50, delegated: 0.5 });
  assert.deepEqual(cuts.cuts, [
    { pot: 'infrastructure', percent: 75 }, { pot: 'industry', percent: 75 }, { pot: 'education', percent: 40 }
  ]);
  assert.deepEqual(resolveKfCuts({ contributionPercent: 98, delegated: 0.02 }).cuts, [], 'pri skoro punom doprinosu KF ne smanjuje');
  const recommended = resolveRecommendedShares(shares(), factors, pots);
  assert.equal(Object.values(recommended).reduce((sum, value) => sum + value, 0), 100);
  assert.ok(recommended.infrastructure > 15 && recommended.industry > 20 && recommended.military < 35);
  // Kasa sa 0% ipak dobija preporuku (polazi od podrazumijevanog procenta).
  assert.ok(resolveRecommendedShares(shares({ infrastructure: 0, foreign: 30 }), factors, pots).infrastructure > 0);
  const rows = buildRecommendationRows(shares(), recommended);
  assert.equal(rows.length, 5);
  assert.equal(rows.find((row) => row.key === 'infrastructure').delta, recommended.infrastructure - 15);
});

test('citljiv opis preporuke: bez faktora i bez prihvatanja', () => {
  const payload = buildBudgetRequest({
    confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'Republika', contributionPercent: 50, turnNumber: 8,
    cycleTurns: 4, funding: { contributionPercent: 60, delegated: 0.4 }, currentShares: shares()
  });
  const text = describeBudgetRequest({ ...payload, baselineShares: shares() });
  assert.match(text, /KF smanjuje svoja ulaganja: infrastruktura -60%, fabrike -60%, obrazovanje -32%; vojsku zadržava/);
  assert.match(text, /infrastruktura 15% -> \d+%/);
  assert.match(text, /samo preporuka/);
  assert.doesNotMatch(text, /x1\.|traži|preuzme/);
  // Cilj provjere je preporucena raspodjela kasa.
  const evaluation = evaluateBudgetCompliance({
    pots: payload.pots, factors: payload.factors, baselineShares: shares(), currentShares: payload.recommendedShares, recommendedShares: payload.recommendedShares
  });
  assert.equal(evaluation.result, BUDGET_COMPLIANCE_RESULT.FULFILLED);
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
  assert.match(recommendEducation({ universityControl: 'guided', universityCount: 3, kfPaidUniversities: 1 }).note, /1 održava KF/);
});

test('zahtjev sa preporukom ukljucuje obrazovanje; rucni izbor kasa se provjerava', () => {
  const base = { confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'Republika', contributionPercent: 50, turnNumber: 8, cycleTurns: 4 };
  const recommended = buildBudgetRequest({ ...base, education: recommendEducation({ universityControl: 'autonomous', universityCount: 1 }) });
  assert.deepEqual(recommended.pots, ['infrastructure', 'industry', 'education']);
  assert.deepEqual(recommended.factors, { infrastructure: 1.4, industry: 1.4, education: 1.3, military: 0.85 });
  assert.match(describeBudgetRequest(recommended), /Obrazovanje: univerziteti/);
  const federal = buildBudgetRequest({ ...base, education: recommendEducation({ universityControl: 'federal', universityCount: 1 }) });
  assert.deepEqual(federal.pots, ['infrastructure', 'industry']);
  const manual = buildBudgetRequest({ ...base, pots: ['education'], education: recommendEducation({ universityControl: 'federal', universityCount: 1 }) });
  assert.deepEqual(manual.factors, { education: 1.1, military: 0.85 });
  assert.deepEqual(normalizeRequestPots(['education', 'infrastructure']).pots, ['infrastructure', 'education']);
  assert.ok(normalizeRequestPots([]).error);
  assert.ok(normalizeRequestPots(['military']).error);
});

test('zadati udjeli (targetShares) i smjernica KF (REQ-SW-1344, #851)', () => {
  const current = shares();
  const target = { military: 20, education: 20, industry: 25, infrastructure: 25, foreign: 10 };
  const factors = resolveTargetFactors(current, target);
  assert.ok(factors.military < 1 && factors.foreign < 1);
  assert.ok(factors.infrastructure > 1 && factors.industry > 1 && factors.education > 1);
  assert.equal(resolveTargetFactors(current, current).military, 1);

  assert.equal(normalizeRecommendationNote('  Prvi\n  prioritet  ').note, 'Prvi prioritet');
  assert.ok(normalizeRecommendationNote('a'.repeat(MAX_RECOMMENDATION_NOTE + 1)).error);

  const payload = buildBudgetRequest({
    confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'NR Slovenija',
    contributionPercent: 50, turnNumber: 8, cycleTurns: 4, pots: ['infrastructure', 'industry'],
    currentShares: current, targetShares: target, note: 'Fokus na pruge.'
  });
  assert.equal(payload.customShares, true);
  assert.deepEqual(payload.recommendedShares, target);
  assert.equal(payload.note, 'Fokus na pruge.');
  assert.match(describeBudgetRequest({ ...payload, baselineShares: current }), /Smjernica KF: Fokus na pruge\./);
});
