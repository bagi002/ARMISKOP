import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_RECOMMENDATION_NOTE, buildBudgetRequest, buildRecommendationRows,
  describeBudgetRequest, describeBudgetCompliance, evaluateBudgetCompliance, normalizeRecommendationNote,
  normalizeRequestPots, readCompliancePercent, recommendEducation, resolveKfCuts, resolveRecommendationAnchor,
  resolveRecommendedShares, resolveTargetFactors
} from '../../../shared/confederation/index.js';

// Issue #345/#351: rucne preporuke, preporuka za obrazovanje i procenat ispunjenja preporuke (REQ-SW-873..879, REQ-SW-1498).
const shares = (overrides = {}) => ({ military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15, ...overrides });
const pots = ['infrastructure', 'industry'];
const factors = { infrastructure: 1.4, industry: 1.4, military: 0.85 };

test('ispunjenje je procenat puta od osnove do preporuke, a višak jedne kase ne pokriva drugu (#1120)', () => {
  const request = { pots, factors, baselineShares: shares(), recommendedShares: shares({ infrastructure: 21, industry: 26, military: 23 }) };
  const percent = (overrides) => evaluateBudgetCompliance(request, shares(overrides)).percent;
  assert.equal(percent({}), 0, 'bez promjene nema ispunjenja');
  assert.equal(percent({ infrastructure: 18, military: 32 }), 25);
  assert.equal(percent({ infrastructure: 18, industry: 23, military: 29 }), 50);
  assert.equal(percent({ infrastructure: 40, military: 10 }), 50, 'infrastruktura preko preporuke ne pokriva fabrike');
  assert.equal(percent({ infrastructure: 21, industry: 26, military: 23 }), 100);
  assert.equal(percent({ infrastructure: 5, military: 45 }), 0, 'udaljavanje od preporuke nije ispod nule');
  const partial = evaluateBudgetCompliance(request, shares({ infrastructure: 18, military: 32 }));
  assert.equal(describeBudgetCompliance('Republika', partial),
    'Republika ispunjava 25% budžetske preporuke KF: infrastruktura 15% → 18% (preporuka 21%), fabrike 20% → 20% (preporuka 26%)');
  // Stariji zahtjev bez raspodjele: cilj je podrazumijevani procenat x faktor (15 x 1.4 i 20 x 1.4).
  assert.deepEqual(evaluateBudgetCompliance({ pots, factors, baselineShares: shares() }, shares()).rows.map((row) => row.target), [21, 28]);
});

test('zadati procenti se ocjenjuju po svih pet kasa i u oba smjera (#1120)', () => {
  const target = { military: 20, education: 20, industry: 25, infrastructure: 25, foreign: 10 };
  const request = { pots: ['industry'], customShares: true, baselineShares: shares(), recommendedShares: target };
  assert.equal(evaluateBudgetCompliance(request, target).percent, 100);
  assert.equal(evaluateBudgetCompliance(request, shares({ military: 20, foreign: 30 })).percent, 38, '15 od 40 poena: samo vojska je smanjena');
  const keep = { ...request, recommendedShares: shares() };
  assert.equal(evaluateBudgetCompliance(keep, shares()).percent, 100, 'traži se ono što već jeste');
  assert.equal(evaluateBudgetCompliance(keep, shares({ military: 25, foreign: 25 })).percent, 90);
});

test('republika koja prati preporuku ne dobija novu na već povećane procente (#1120)', () => {
  const previous = { pots, baselineShares: shares(), recommendedShares: shares({ infrastructure: 21, industry: 26, military: 23 }) };
  const following = shares({ infrastructure: 18, military: 32 });
  assert.deepEqual(resolveRecommendationAnchor(previous, following), shares());
  assert.deepEqual(resolveRecommendationAnchor({ ...previous, anchorShares: shares({ foreign: 10, military: 40 }) }, following), shares({ foreign: 10, military: 40 }));
  const ignoring = shares({ infrastructure: 14, military: 36 });
  assert.equal(resolveRecommendationAnchor(previous, ignoring), ignoring, 'ko je ne prati, kreće od sadašnje raspodjele');
  assert.equal(resolveRecommendationAnchor(null, following), following);
});

test('ocjene iz ranijih partija čitaju se kao procenat (#1120)', () => {
  assert.equal(readCompliancePercent({ result: 'partial', baseline: 35, current: 38, target: 47 }), 25);
  assert.equal(readCompliancePercent({ result: 'fulfilled', baseline: 50, current: 50, target: 49 }), 100);
  assert.equal(readCompliancePercent({ percent: 62, rows: [] }), 62);
  assert.equal(readCompliancePercent({ result: 'void', superseded: true }), null);
  assert.equal(readCompliancePercent(null), null);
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
  assert.equal(evaluateBudgetCompliance({ ...payload, baselineShares: shares() }, payload.recommendedShares).percent, 100);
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
