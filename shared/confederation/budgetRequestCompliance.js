import { DEFAULT_BUDGET_SHARES } from '../economy/stateBudgetPolicy.js';
import { DEFAULT_REQUEST_POTS, describeRequestPots } from './budgetRequestPots.js';

// Provjera ispunjenja prihvacenog budzetskog zahtjeva KF i posljedice stalnog oglusivanja (REQ-SW-876, REQ-SW-877, #345).
const BUDGET_COMPLIANCE = Object.freeze({
  // Republika ispunjava zahtjev kada zbir procenata trazenih kasa poraste bar 1 procentni poen po kasi
  // u odnosu na raspodjelu kad je zahtjev poslat, ili kada vec dostize ciljni nivo
  // (podrazumijevani procenat kase x faktor zahtjeva, npr. infrastruktura 15% x 1.4 + industrija 20% x 1.4 = 49%).
  raisePerPot: 1,
  // Odnos clanica-KF: ispunjeno +1, djelimicno (rast manji od trazenog) -1, neispunjeno -4.
  relation: Object.freeze({ fulfilled: 1, partial: -1, unfulfilled: -4 }),
  // Svako prethodno oglusivanje zaredom (odbijen/istekao ili neispunjen zahtjev) dodaje -2, najvise 3 puta:
  // oglusivanje -3, -5, -7, -9; neispunjen zahtjev -4, -6, -8, -10.
  streakStep: -2,
  streakMaxSteps: 3,
  // Od treceg oglusivanja zaredom hronika i izvjestaj to nazivaju stalnim oglusivanjem.
  persistentStreak: 3
});

const BUDGET_COMPLIANCE_RESULT = Object.freeze({ FULFILLED: 'fulfilled', PARTIAL: 'partial', UNFULFILLED: 'unfulfilled', VOID: 'void' });

const round1 = (value) => Math.round(value * 10) / 10;

function sumShares(shares, pots) {
  return round1(pots.reduce((sum, pot) => sum + (Number(shares?.[pot]) || 0), 0));
}

function resolveComplianceTarget(pots, factors) {
  return round1(pots.reduce((sum, pot) => sum + DEFAULT_BUDGET_SHARES[pot] * (Number(factors?.[pot]) || 1), 0));
}

// { result, baseline, current, delta, required, target }: poredi raspodjelu republike sa onom pri slanju zahtjeva.
function evaluateBudgetCompliance({ pots, factors, baselineShares, currentShares }) {
  const chosen = pots?.length ? pots : DEFAULT_REQUEST_POTS;
  const baseline = sumShares(baselineShares, chosen);
  const current = sumShares(currentShares, chosen);
  const delta = round1(current - baseline);
  const required = BUDGET_COMPLIANCE.raisePerPot * chosen.length;
  const target = resolveComplianceTarget(chosen, factors);
  let result = BUDGET_COMPLIANCE_RESULT.UNFULFILLED;
  if (delta >= required || current >= target) result = BUDGET_COMPLIANCE_RESULT.FULFILLED;
  else if (delta > 0) result = BUDGET_COMPLIANCE_RESULT.PARTIAL;
  return { result, baseline, current, delta, required, target };
}

// Odbijen/istekao zahtjev ili neispunjen prihvacen zahtjev je oglusivanje; ispunjen prekida niz.
function classifyBudgetRequest(request) {
  if (request.status === 'rejected' || request.status === 'expired') return 'miss';
  if (request.status !== 'confirmed') return 'neutral';
  const result = request.payload?.compliance?.result;
  if (result === BUDGET_COMPLIANCE_RESULT.UNFULFILLED) return 'miss';
  return result === BUDGET_COMPLIANCE_RESULT.FULFILLED ? 'hit' : 'neutral';
}

// Broj oglusivanja zaredom prije ovog zahtjeva (previous: raniji zahtjevi iste KF istoj republici, po redu).
function countBudgetRequestMisses(previous) {
  let misses = 0;
  for (let index = previous.length - 1; index >= 0; index -= 1) {
    const kind = classifyBudgetRequest(previous[index]);
    if (kind === 'hit') break;
    if (kind === 'miss') misses += 1;
  }
  return misses;
}

function resolveBudgetMissPenalty(base, previousMisses) {
  return base + BUDGET_COMPLIANCE.streakStep * Math.min(Math.max(0, previousMisses), BUDGET_COMPLIANCE.streakMaxSteps);
}

function describeBudgetMissStreak(previousMisses) {
  const count = previousMisses + 1;
  if (count < 2) return '';
  return count >= BUDGET_COMPLIANCE.persistentStreak ? ` (stalno oglusivanje: ${count}. put zaredom)` : ` (${count}. put zaredom)`;
}

function describeBudgetCompliance(memberName, pots, evaluation) {
  const shares = `udio kasa ${describeRequestPots(pots)} ${evaluation.baseline}% -> ${evaluation.current}%`;
  if (evaluation.result === BUDGET_COMPLIANCE_RESULT.FULFILLED) return `${memberName} ispunjava budzetski zahtjev KF: ${shares}`;
  if (evaluation.result === BUDGET_COMPLIANCE_RESULT.PARTIAL) {
    return `${memberName} djelimicno ispunjava budzetski zahtjev KF: ${shares}, trazeno +${evaluation.required} poena`;
  }
  return `${memberName} ne ulaze u kase koje je preuzela na zahtjev KF: ${shares}`;
}

export {
  BUDGET_COMPLIANCE, BUDGET_COMPLIANCE_RESULT, classifyBudgetRequest, countBudgetRequestMisses, describeBudgetCompliance, describeBudgetMissStreak,
  evaluateBudgetCompliance, resolveComplianceTarget, resolveBudgetMissPenalty
};
