// Zahtjevi KF republikama za njihove budzete (REQ-SW-856..858, Issue #337).
// Kad republika zadrzava dio prihoda, premijer KF trazi da ona preuzme infrastrukturu i fabrike,
// da zbirni efekat bude kao da KF upravlja cijelim budzetom. Republika moze da se oglusi.
const BUDGET_REQUEST_KIND = 'confederation_budget_request';

const BUDGET_REQUEST = Object.freeze({
  // Zahtjev ide samo republici koja zadrzava bar 15% (doprinos <= 85%).
  minMemberDelegated: 0.15,
  // Vazi dva ciklusa budzeta KF.
  validCycles: 2,
  // Kod republike koja prihvati: tezina x (1 + 0.8 x zadrzani udio) za infrastrukturu i industriju,
  // vojska x (1 - 0.3 x zadrzani udio), jer odbranu nosi KF. Pri doprinosu 50%: x1.4 i x0.85.
  memberBoost: Object.freeze({ infrastructure: 0.8, industry: 0.8 }),
  memberMilitaryEase: 0.3,
  // Spremnost = 0.75 + odnos/250 - 0.005 x zelja za nezavisnoscu + 0.004 x teznja ka KF; prihvata od 0.5.
  accept: Object.freeze({ base: 0.75, relationDivisor: 250, desireWeight: 0.005, biasWeight: 0.004, threshold: 0.5 }),
  // Blage posljedice na odnos clanica-KF.
  relation: Object.freeze({ accepted: 2, ignored: -3 })
});

const round2 = (value) => Math.round(value * 100) / 100;

function resolveMemberDelegated(contributionPercent) {
  return round2(Math.max(0, Math.min(1, 1 - (Number(contributionPercent) || 0) / 100)));
}

function resolveMemberFactors(memberDelegated) {
  return {
    infrastructure: round2(1 + BUDGET_REQUEST.memberBoost.infrastructure * memberDelegated),
    industry: round2(1 + BUDGET_REQUEST.memberBoost.industry * memberDelegated),
    military: round2(1 - BUDGET_REQUEST.memberMilitaryEase * memberDelegated)
  };
}

// Payload zahtjeva ili null kada republika daje skoro sve (nema sta da preuzme).
function buildBudgetRequest({ confederationId, confederationName, memberId, memberName, contributionPercent, turnNumber, cycleTurns }) {
  const memberDelegated = resolveMemberDelegated(contributionPercent);
  if (memberDelegated < BUDGET_REQUEST.minMemberDelegated) return null;
  return {
    confederationId: Number(confederationId), confederationName, memberId: Number(memberId), memberName,
    contributionPercent: Number(contributionPercent), memberDelegated,
    factors: resolveMemberFactors(memberDelegated),
    validUntilTurn: Number(turnNumber) + Math.max(1, Number(cycleTurns) || 1) * BUDGET_REQUEST.validCycles
  };
}

function describeBudgetRequest(payload) {
  const { factors } = payload;
  return `${payload.confederationName} trazi od republike ${payload.memberName} (doprinos ${payload.contributionPercent}%) `
    + `da preuzme infrastrukturu i fabrike: infrastruktura x${factors.infrastructure}, industrija x${factors.industry}, `
    + `vojska x${factors.military} u republickom budzetu do poteza ${payload.validUntilTurn}.`;
}

// AI odluka republike: odnos prema KF, zelja za nezavisnoscu i teznja ka jakoj KF (powerBias).
function decideBudgetRequest({ relation = 0, independenceDesire = 40, powerBias = 0 } = {}) {
  const weights = BUDGET_REQUEST.accept;
  const score = round2(weights.base + (Number(relation) || 0) / weights.relationDivisor
    - weights.desireWeight * (Number(independenceDesire) || 0) + weights.biasWeight * (Number(powerBias) || 0));
  const accept = score >= weights.threshold;
  const reason = accept
    ? `republika preuzima infrastrukturu i fabrike (spremnost ${score})`
    : `republika se oglusila: zeli samostalan budzet (spremnost ${score}, zelja za nezavisnoscu ${Math.round(Number(independenceDesire) || 0)}%)`;
  return { accept, score, reason };
}

// Prihvacen zahtjev mijenja situacione faktore republike dok vazi.
function applyMemberBudgetRequest(situation, payload, turnNumber) {
  if (!payload?.factors || Number(turnNumber) > Number(payload.validUntilTurn)) return situation;
  const base = situation ?? { factors: { military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 }, reasons: [] };
  const factors = { ...base.factors };
  Object.entries(payload.factors).forEach(([key, value]) => { factors[key] = round2((factors[key] ?? 1) * value); });
  const reason = `zahtjev KF ${payload.confederationName}: infrastruktura x${payload.factors.infrastructure}, `
    + `industrija x${payload.factors.industry}, vojska x${payload.factors.military} (do poteza ${payload.validUntilTurn})`;
  return { factors, reasons: [...(base.reasons ?? []), reason] };
}

export {
  BUDGET_REQUEST, BUDGET_REQUEST_KIND, applyMemberBudgetRequest, buildBudgetRequest, decideBudgetRequest,
  describeBudgetRequest, resolveMemberDelegated, resolveMemberFactors
};
