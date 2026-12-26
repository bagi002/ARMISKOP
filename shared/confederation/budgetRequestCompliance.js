import { BUDGET_KEYS, DEFAULT_BUDGET_SHARES } from '../economy/stateBudgetPolicy.js';
import { POT_NAMES } from './budgetRecommendation.js';
import { DEFAULT_REQUEST_POTS } from './budgetRequestPots.js';

// Koliko procenata budzetske preporuke KF republika ispunjava (REQ-SW-876, REQ-SW-1498, Issue #345/#351/#1120).
// Samo informacija za KF i republiku: preporuka nema posljedica na odnos (REQ-SW-877).
const BUDGET_COMPLIANCE_RESULT = Object.freeze({ VOID: 'void' });

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const shareOf = (shares, key) => Number(shares?.[key]) || 0;

// Preporuceni procenat kase; stariji zahtjevi bez raspodjele imaju samo faktor na podrazumijevani procenat.
function targetOf(key, { factors, recommendedShares }) {
  if (recommendedShares) return shareOf(recommendedShares, key);
  return Math.round(DEFAULT_BUDGET_SHARES[key] * (Number(factors?.[key]) || 1));
}

// Zadati procenti vaze za svih 5 kasa; automatska preporuka ocjenjuje samo kase koje KF prepusta republici.
function askedKeys({ pots, customShares }) {
  if (customShares) return BUDGET_KEYS;
  return pots?.length ? pots : DEFAULT_REQUEST_POTS;
}

// { percent, rows: [{ key, from, now, target }] }: predjeni dio puta od osnove (raspodjela pri slanju) do preporuke.
// Kasa koja predje preporuku ne nadoknadjuje onu koja zaostaje.
function evaluateBudgetCompliance(request, currentShares) {
  const anchor = request.anchorShares ?? request.baselineShares;
  const rows = askedKeys(request)
    .map((key) => ({ key, from: shareOf(anchor, key), now: shareOf(currentShares, key), target: targetOf(key, request) }));
  const moving = rows.filter((row) => row.target !== row.from && (request.customShares || row.target > row.from));
  if (!moving.length) {
    // Preporuka trazi ono sto republika vec radi: ocjenjuje se koliko je raspodjela ostala ista.
    const off = request.customShares ? rows.reduce((sum, row) => sum + Math.abs(row.now - row.target), 0) / 2 : 0;
    return { percent: Math.round(Math.max(0, 100 - off)), rows };
  }
  const weight = (row) => Math.abs(row.target - row.from);
  const done = moving.reduce((sum, row) => sum + weight(row) * clamp01((row.now - row.from) / (row.target - row.from)), 0);
  return { percent: Math.round((done / moving.reduce((sum, row) => sum + weight(row), 0)) * 100), rows: moving };
}

// Osnova nove preporuke (REQ-SW-1498): republika koja prati prethodnu ne dobija novu, jos vecu preporuku na vec
// povecane procente. Bez prethodne, ili kad je republika ne prati, osnova je njena sadasnja raspodjela.
function resolveRecommendationAnchor(previous, currentShares) {
  const anchor = previous?.anchorShares ?? previous?.baselineShares;
  if (!anchor || !previous.recommendedShares) return currentShares;
  return evaluateBudgetCompliance(previous, currentShares).percent > 0 ? anchor : currentShares;
}

// Sacuvan ishod kao procenat: raniji ishodi (slijedi / ne slijedi) imaju zbirove kasa, pa se racuna isti dio puta.
function readCompliancePercent(compliance) {
  if (!compliance || compliance.result === BUDGET_COMPLIANCE_RESULT.VOID) return null;
  if (Number.isFinite(compliance.percent)) return compliance.percent;
  const { baseline, current, target } = compliance;
  if (![baseline, current, target].every(Number.isFinite)) return null;
  return target > baseline ? Math.round(clamp01((current - baseline) / (target - baseline)) * 100) : 100;
}

function describeComplianceRows(rows) {
  return (rows ?? []).map((row) => `${POT_NAMES[row.key]} ${row.from}% → ${row.now}% (preporuka ${row.target}%)`).join(', ');
}

function describeBudgetCompliance(memberName, evaluation) {
  const detail = describeComplianceRows(evaluation.rows);
  return `${memberName} ispunjava ${evaluation.percent}% budžetske preporuke KF${detail ? `: ${detail}` : ''}`;
}

export {
  BUDGET_COMPLIANCE_RESULT, describeBudgetCompliance, describeComplianceRows, evaluateBudgetCompliance, readCompliancePercent,
  resolveRecommendationAnchor
};
