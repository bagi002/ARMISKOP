import assert from 'node:assert/strict';
import test from 'node:test';
import { BUDGET_KEYS } from '../../shared/economy/index.js';
import { planStateBudget } from '../../shared/government/index.js';
import {
  BUDGET_REQUEST, applyConfederationFunding, applyMemberBudgetRequest, buildBudgetRequest, decideBudgetRequest,
  resolveConfederationFunding
} from '../../shared/confederation/index.js';

// Issue #337: KF trosi prema doprinosu clanica (REQ-SW-855) i salje budzetske zahtjeve republikama (REQ-SW-856..858).
const zero = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));

function kfInput(expectedIncome) {
  return {
    cycleTurns: 4, expectedIncome, profile: 'balanced', inertia: false,
    shares: { military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15 },
    mandatoryNext: { ...zero, military: 20_000 }, balances: zero, deficitPots: [],
    situation: { factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] },
    proposals: {
      military: { desired: 300_000, reasons: [], invests: false },
      education: { desired: 150_000, reasons: [], invests: true },
      industry: { desired: 400_000, reasons: [], invests: true },
      infrastructure: { desired: 300_000, reasons: [], invests: true },
      foreign: { desired: 0, reasons: [], invests: false }
    }
  };
}

const amount = (plan, income, key) => (plan.shares[key] / 100) * income * 4;

test('prosjek doprinosa je ponderisan bruto prihodom clanica', () => {
  const funding = resolveConfederationFunding([
    { grossIncome: 300_000, contributionPercent: 40 },
    { grossIncome: 100_000, contributionPercent: 100 }
  ]);
  assert.equal(funding.contributionPercent, 55);
  assert.equal(funding.delegated, 0.45);
  assert.equal(resolveConfederationFunding([]), null);
});

test('pun doprinos ne mijenja raspodjelu KF', () => {
  const input = kfInput(250_000);
  assert.equal(applyConfederationFunding(input, resolveConfederationFunding([{ grossIncome: 1, contributionPercent: 100 }])), input);
});

test('pri 50% doprinosa KF cuva vojsku, a najvise smanjuje infrastrukturu i fabrike', () => {
  const full = planStateBudget(kfInput(250_000));
  const halfIncome = 125_000;
  const funding = resolveConfederationFunding([{ grossIncome: 100, contributionPercent: 50 }]);
  const adjusted = applyConfederationFunding(kfInput(halfIncome), funding);
  assert.equal(adjusted.proposals.infrastructure.desired, 75_000, 'zelja infrastrukture x0.25');
  assert.equal(adjusted.proposals.education.desired, 90_000, 'zelja obrazovanja x0.6');
  assert.equal(adjusted.situation.factors.military, 2);
  assert.equal(adjusted.situation.factors.infrastructure, 0.6);
  const half = planStateBudget(adjusted);
  const naive = planStateBudget(kfInput(halfIncome));
  const military = amount(half, halfIncome, 'military');
  assert.ok(military >= 0.8 * amount(full, 250_000, 'military'), `vojska ${military} ostaje blizu nivoa punog budzeta`);
  assert.ok(military > amount(naive, halfIncome, 'military'), 'bez prilagodjavanja vojska bi dobila manje');
  const cut = (key) => 1 - amount(half, halfIncome, key) / amount(full, 250_000, key);
  assert.ok(cut('infrastructure') > cut('education'), 'infrastruktura pada vise od obrazovanja');
  assert.ok(cut('industry') > 0.5, 'fabrike padaju vise od pola');
});

test('obaveze ciklusa i namjenska rezerva se ne smanjuju', () => {
  const input = kfInput(100_000);
  input.mandatoryNext = { ...zero, infrastructure: 50_000 };
  input.proposals.education = { desired: 80_000, reasons: [], invests: true, priority: { need: 80_000 } };
  const adjusted = applyConfederationFunding(input, { contributionPercent: 30, ratio: 0.3, delegated: 0.7, memberCount: 1 });
  assert.equal(adjusted.proposals.infrastructure.desired, 200_000);
  assert.equal(adjusted.proposals.education.desired, 80_000);
});

test('zahtjev ide samo republici koja zadrzava bar 15% i vazi dva ciklusa', () => {
  const base = { confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'Republika', turnNumber: 10, cycleTurns: 4 };
  assert.equal(buildBudgetRequest({ ...base, contributionPercent: 90 }), null);
  const request = buildBudgetRequest({ ...base, contributionPercent: 50 });
  assert.deepEqual(request.factors, { infrastructure: 1.4, industry: 1.4, military: 0.85 });
  assert.equal(request.validUntilTurn, 18);
});

test('republika odlucuje po odnosu, zelji za nezavisnoscu i teznji ka KF', () => {
  assert.equal(decideBudgetRequest({ relation: 0, independenceDesire: 40, powerBias: 0 }).accept, true);
  assert.equal(decideBudgetRequest({ relation: 30, independenceDesire: 10, powerBias: 25 }).accept, true);
  assert.equal(decideBudgetRequest({ relation: -20, independenceDesire: 80, powerBias: 0 }).accept, false);
  assert.equal(decideBudgetRequest({ relation: 0, independenceDesire: 50, powerBias: -25 }).accept, false);
  assert.ok(BUDGET_REQUEST.relation.ignored < 0 && BUDGET_REQUEST.relation.accepted > 0);
});

test('prihvacen zahtjev pomjera tezine republike dok vazi', () => {
  const payload = buildBudgetRequest({
    confederationId: 1, confederationName: 'KF', memberId: 2, memberName: 'R', contributionPercent: 50, turnNumber: 10, cycleTurns: 4
  });
  const situation = { factors: { military: 1, education: 1, industry: 1.2, infrastructure: 1, foreign: 1 }, reasons: [] };
  const applied = applyMemberBudgetRequest(situation, payload, 12);
  assert.equal(applied.factors.industry, 1.68);
  assert.equal(applied.factors.military, 0.85);
  assert.equal(applied.reasons.length, 1);
  assert.equal(applyMemberBudgetRequest(situation, payload, 19), situation, 'istekao zahtjev ne djeluje');
});
