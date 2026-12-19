import { STATE_BUDGET } from '../economy/stateBudgetPolicy.js';
import { isLaborSlack, isLaborTight } from './laborMarketPolicy.js';

// Neiskoriscen saldo kase Infrastruktura (REQ-SW-749, Issue #19). Infrastruktura po potezu trosi najvise svoj
// udio kase i 25% u fazi viska, pa kod stila Cuvar ili ogranicenja po gradu novac moze zauvijek lezati.
// Rezerva ostaje (obaveze + cuvanje nivoa za 2 poteza, REQ-SW-1121) plus ovopotezna potrosnja, da sljedeci potez
// moze isto toliko ulagati; prenosi se samo ostatak, i to samo ako je bar 10% stanja kase.
const INFRA_IDLE_MIN_SHARE = 0.1;
const NEEDS_MONEY_TEXT = /nema dovoljno novca/;

// Industrija je koristan primalac kada trziste nije zategnuto i ministar u ovom potezu nije imao dovoljno novca.
function industryNeedsMoney(industryPlan) {
  if (!industryPlan || industryPlan.laborTight) return false;
  const available = Number(industryPlan.available) || 0;
  const exhausted = available > 0 && (Number(industryPlan.remaining) || 0) <= available * 0.01;
  return exhausted || (industryPlan.skipped ?? []).some((entry) => NEEDS_MONEY_TEXT.test(entry.text ?? ''));
}

/**
 * Primaoci viska infrastrukture: Industrija pri visokoj nezaposlenosti ako joj treba novac, inace Obrazovanje.
 * blockedReceivers: kase koje su u ovom potezu vec poslale novac Infrastrukturi (novac se ne vraca nazad).
 */
function resolveInfrastructureIdleReceivers({ labor, industryPlan, educationActive = true, blockedReceivers = [] } = {}) {
  const blocked = new Set(blockedReceivers);
  const weights = {};
  if (labor && isLaborSlack(labor) && industryNeedsMoney(industryPlan) && !blocked.has(STATE_BUDGET.INDUSTRY)) {
    weights[STATE_BUDGET.INDUSTRY] = 2;
  }
  if (educationActive && !blocked.has(STATE_BUDGET.EDUCATION)) {
    weights[STATE_BUDGET.EDUCATION] = labor && isLaborTight(labor) ? 2 : 1;
  }
  return weights;
}

// Dodatna rezerva (preko obaveza i cuvanja): ovopotezna potrosnja ministra infrastrukture.
function resolveInfrastructureExtraReserve(plan) {
  return Math.max(0, Number(plan?.spent) || 0);
}

// Najmanji iznos koji se prenosi: 10% stanja kase (sitni ostaci ostaju infrastrukturi).
function resolveInfrastructureMinIdle(balance) {
  return Math.max(1, (Number(balance) || 0) * INFRA_IDLE_MIN_SHARE);
}

export {
  INFRA_IDLE_MIN_SHARE,
  industryNeedsMoney,
  resolveInfrastructureExtraReserve,
  resolveInfrastructureMinIdle,
  resolveInfrastructureIdleReceivers
};
