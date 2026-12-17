import { DEFAULT_BUDGET_SHARES } from '../economy/stateBudgetPolicy.js';
import { DEFAULT_REQUEST_POTS, describeRequestPots } from './budgetRequestPots.js';

// Provjera da li republika slijedi budzetsku preporuku KF (REQ-SW-876, Issue #345/#351). Samo informacija u panelu
// i izvjestaju premijera KF: preporuka se ne prihvata niti odbija i nema posljedica na odnos (REQ-SW-877).
const BUDGET_COMPLIANCE = Object.freeze({
  // Republika slijedi preporuku kada zbir procenata preporucenih kasa poraste bar 1 procentni poen po kasi
  // u odnosu na raspodjelu kad je preporuka poslata, ili kada vec dostize ciljni nivo (preporucena raspodjela).
  raisePerPot: 1
});

const BUDGET_COMPLIANCE_RESULT = Object.freeze({ FULFILLED: 'fulfilled', PARTIAL: 'partial', UNFULFILLED: 'unfulfilled', VOID: 'void' });

const round1 = (value) => Math.round(value * 10) / 10;

function sumShares(shares, pots) {
  return round1(pots.reduce((sum, pot) => sum + (Number(shares?.[pot]) || 0), 0));
}

// Cilj: zbir preporucenih procenata kasa; za starije zahtjeve bez preporucene raspodjele podrazumijevani procenat x faktor.
function resolveComplianceTarget(pots, factors, recommendedShares = null) {
  if (recommendedShares) return sumShares(recommendedShares, pots);
  return round1(pots.reduce((sum, pot) => sum + DEFAULT_BUDGET_SHARES[pot] * (Number(factors?.[pot]) || 1), 0));
}

// { result, baseline, current, delta, required, target }: poredi raspodjelu republike sa onom pri slanju preporuke.
function evaluateBudgetCompliance({ pots, factors, baselineShares, currentShares, recommendedShares = null }) {
  const chosen = pots?.length ? pots : DEFAULT_REQUEST_POTS;
  const baseline = sumShares(baselineShares, chosen);
  const current = sumShares(currentShares, chosen);
  const delta = round1(current - baseline);
  const required = BUDGET_COMPLIANCE.raisePerPot * chosen.length;
  const target = resolveComplianceTarget(chosen, factors, recommendedShares);
  let result = BUDGET_COMPLIANCE_RESULT.UNFULFILLED;
  if (delta >= required || current >= target) result = BUDGET_COMPLIANCE_RESULT.FULFILLED;
  else if (delta > 0) result = BUDGET_COMPLIANCE_RESULT.PARTIAL;
  return { result, baseline, current, delta, required, target };
}

function describeBudgetCompliance(memberName, pots, evaluation) {
  const shares = `udio kasa ${describeRequestPots(pots)} ${evaluation.baseline}% -> ${evaluation.current}% (preporuka ${evaluation.target}%)`;
  if (evaluation.result === BUDGET_COMPLIANCE_RESULT.FULFILLED) return `${memberName} slijedi budzetsku preporuku KF: ${shares}`;
  if (evaluation.result === BUDGET_COMPLIANCE_RESULT.PARTIAL) return `${memberName} djelimicno slijedi budzetsku preporuku KF: ${shares}`;
  return `${memberName} ne slijedi budzetsku preporuku KF: ${shares}`;
}

export {
  BUDGET_COMPLIANCE, BUDGET_COMPLIANCE_RESULT, describeBudgetCompliance, evaluateBudgetCompliance, resolveComplianceTarget
};
