import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUDGET_REQUEST, buildBudgetRequest, resolveConfederationFunding, resolveFundingScales
} from '../../../shared/confederation/index.js';

// Issue #337: KF trosi prema doprinosu clanica (REQ-SW-855) i salje budzetske zahtjeve republikama (REQ-SW-856..858).

test('prosjek doprinosa je ponderisan bruto prihodom clanica', () => {
  const funding = resolveConfederationFunding([
    { grossIncome: 300_000, contributionPercent: 40 },
    { grossIncome: 100_000, contributionPercent: 100 }
  ]);
  assert.equal(funding.contributionPercent, 55);
  assert.equal(funding.delegated, 0.45);
  assert.equal(resolveConfederationFunding([]), null);
});

test('pun doprinos ne mijenja vrijednost ponuda savezne vlade', () => {
  assert.deepEqual(resolveFundingScales(0).desire, { infrastructure: 1, industry: 1, education: 1 });
});

test('pri 50% doprinosa najvise gube infrastruktura i fabrike, obrazovanje manje, a vojska nista', () => {
  const { delegated } = resolveConfederationFunding([{ grossIncome: 100, contributionPercent: 50 }]);
  assert.deepEqual(resolveFundingScales(delegated).desire, { infrastructure: 0.25, industry: 0.25, education: 0.6 });
  assert.equal(resolveFundingScales(delegated).desire.military, undefined);
  assert.equal(resolveFundingScales(0.9).desire.infrastructure, 0.1, 'civilna ponuda nikad ne nestaje sasvim');
});

test('zahtjev ide samo republici koja zadrzava bar 15% i vazi dva ciklusa', () => {
  const base = { confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'Republika', turnNumber: 10, cycleTurns: 4 };
  assert.equal(buildBudgetRequest({ ...base, contributionPercent: 90 }), null);
  const request = buildBudgetRequest({ ...base, contributionPercent: 50 });
  assert.deepEqual(request.factors, { infrastructure: 1.4, industry: 1.4, military: 0.85 });
  assert.equal(request.validUntilTurn, 18);
});

test('preporuka nema odluke republike ni posljedica na odnos (#351)', () => {
  assert.equal(BUDGET_REQUEST.accept, undefined);
  assert.equal(BUDGET_REQUEST.relation, undefined);
});
