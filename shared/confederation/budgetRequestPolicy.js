import { completeShares } from '../economy/stateBudgetPolicy.js';
import {
  describeBudgetRecommendation, normalizeRecommendationNote, resolveKfCuts, resolveRecommendedShares, resolveTargetFactors
} from './budgetRecommendation.js';
import { DEFAULT_REQUEST_POTS, recommendRequestPots } from './budgetRequestPots.js';

// Budzetske preporuke KF republikama (REQ-SW-856, REQ-SW-879, Issue #337/#351; kase i obrazovanje REQ-SW-873/875, #345).
// Kad republika zadrzava dio prihoda, KF je obavjestava koliko sama smanjuje ulaganja i preporucuje joj raspodjelu
// budzeta, da zbirni efekat bude kao da KF upravlja cijelim budzetom. Preporuka se ne prihvata niti odbija.
const BUDGET_REQUEST_KIND = 'confederation_budget_request';

const BUDGET_REQUEST = Object.freeze({
  // Zahtjev ide samo republici koja zadrzava bar 15% (doprinos <= 85%).
  minMemberDelegated: 0.15,
  // Vazi dva ciklusa budzeta KF.
  validCycles: 2,
  // AI premijer republike dok preporuka vazi: tezina x (1 + 0.8 x zadrzani udio) za infrastrukturu i industriju,
  // vojska x (1 - 0.3 x zadrzani udio), jer odbranu nosi KF. Pri doprinosu 50%: x1.4 i x0.85.
  memberBoost: Object.freeze({ infrastructure: 0.8, industry: 0.8 }),
  memberMilitaryEase: 0.3
});

const round2 = (value) => Math.round(value * 100) / 100;

function resolveMemberDelegated(contributionPercent) {
  return round2(Math.max(0, Math.min(1, 1 - (Number(contributionPercent) || 0) / 100)));
}

const FACTOR_LABELS = Object.freeze({ infrastructure: 'infrastruktura', industry: 'industrija', education: 'obrazovanje', military: 'vojska' });

// pots = trazene kase; obrazovanje nosi svoje pojacanje iz preporuke (educationBoost, REQ-SW-875).
function resolveMemberFactors(memberDelegated, pots = DEFAULT_REQUEST_POTS, educationBoost = 0) {
  const boostOf = (pot) => (pot === 'education' ? educationBoost : BUDGET_REQUEST.memberBoost[pot] ?? 0);
  const factors = Object.fromEntries(pots.map((pot) => [pot, round2(1 + boostOf(pot) * memberDelegated)]));
  return { ...factors, military: round2(1 - BUDGET_REQUEST.memberMilitaryEase * memberDelegated) };
}

function describeFactors(factors) {
  return Object.entries(factors ?? {}).map(([key, value]) => `${FACTOR_LABELS[key] ?? key} x${value}`).join(', ');
}

// Payload preporuke ili null kada republika daje skoro sve (nema sta da preuzme).
// pots: rucni izbor KF; bez njega infrastruktura i fabrike, plus obrazovanje kada ga preporuka trazi.
// funding: doprinos clanica KF (REQ-SW-855) za iznos smanjenja ulaganja KF; currentShares: raspodjela republike.
// targetShares/note: opcionalno rucno zadati procenti (zbir 100) i smjernica KF (REQ-SW-1344, #851).
function buildBudgetRequest({
  confederationId, confederationName, memberId, memberName, contributionPercent, turnNumber, cycleTurns, pots = null, education = null,
  funding = null, currentShares = null, targetShares = null, note = ''
}) {
  const memberDelegated = resolveMemberDelegated(contributionPercent);
  if (memberDelegated < BUDGET_REQUEST.minMemberDelegated) return null;
  const chosen = pots ?? recommendRequestPots(education);
  const customShares = Boolean(targetShares);
  const factors = customShares
    ? resolveTargetFactors(currentShares, targetShares)
    : resolveMemberFactors(memberDelegated, chosen, education?.boost ?? 0);
  const recommendedShares = customShares
    ? completeShares(targetShares)
    : resolveRecommendedShares(currentShares, factors, chosen);
  const cleanNote = normalizeRecommendationNote(note).note ?? '';
  return {
    confederationId: Number(confederationId), confederationName, memberId: Number(memberId), memberName,
    contributionPercent: Number(contributionPercent), memberDelegated, pots: chosen, factors,
    kfCuts: resolveKfCuts(funding ?? { delegated: memberDelegated }),
    recommendedShares,
    ...(customShares ? { customShares: true } : {}),
    ...(cleanNote ? { note: cleanNote } : {}),
    ...(education?.note && chosen.includes('education') ? { educationNote: education.note } : {}),
    validUntilTurn: Number(turnNumber) + Math.max(1, Number(cycleTurns) || 1) * BUDGET_REQUEST.validCycles
  };
}

function describeBudgetRequest(payload) {
  return describeBudgetRecommendation({ ...payload, baselineShares: payload.baselineShares ?? payload.currentShares });
}

// Preporuka koja jos vazi mijenja situacione faktore AI premijera republike.
function applyMemberBudgetRequest(situation, payload, turnNumber) {
  if (!payload?.factors || Number(turnNumber) > Number(payload.validUntilTurn)) return situation;
  const base = situation ?? { factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] };
  const factors = { ...base.factors };
  Object.entries(payload.factors).forEach(([key, value]) => { factors[key] = round2((factors[key] ?? 1) * value); });
  const reason = `preporuka KF ${payload.confederationName}: ${describeFactors(payload.factors)} (do poteza ${payload.validUntilTurn})`;
  return { factors, reasons: [...(base.reasons ?? []), reason] };
}

export {
  BUDGET_REQUEST, BUDGET_REQUEST_KIND, applyMemberBudgetRequest, buildBudgetRequest,
  describeBudgetRequest, describeFactors, resolveMemberDelegated, resolveMemberFactors
};
