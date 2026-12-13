import { allocateLargestRemainder } from './largestRemainder.js';
import { BUDGET_KEYS, completeShares, isSharedExpense, resolveExpenseBudget, splitExpenseAcrossPots } from './stateBudgetPolicy.js';

// Obavezni rashodi sledeceg obracuna po kasi (odrzavanje vojske, rate kredita, UN, reparacije...).
// Doprinos konfederaciji deli se po kasama isto kao pri naplati (REQ-SW-739).
function sumMandatoryByBudget(obligationItems, balances = null) {
  const totals = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  (obligationItems ?? []).forEach((entry) => {
    const amount = Math.max(0, Number(entry.amount) || 0);
    if (!isSharedExpense(entry.key)) {
      totals[resolveExpenseBudget(entry.key)] += amount;
      return;
    }
    Object.entries(splitExpenseAcrossPots(balances, entry.key, amount)).forEach(([key, part]) => { totals[key] += part; });
  });
  return totals;
}

// Minimum kase (REQ-SW-307): procenat ocekivanog prihoda koji pokriva obaveze koje trenutno stanje kase ne pokriva.
function resolveMinimumShares({ mandatory, balances, expectedIncome }) {
  const income = Math.max(0, Number(expectedIncome) || 0);
  const raw = Object.fromEntries(BUDGET_KEYS.map((key) => {
    const missing = Math.max(0, (Number(mandatory[key]) || 0) - Math.max(0, Number(balances[key]) || 0));
    if (missing <= 0) return [key, 0];
    return [key, income > 0 ? Math.min(100, Math.ceil((missing / income) * 100)) : 100];
  }));
  const total = BUDGET_KEYS.reduce((sum, key) => sum + raw[key], 0);
  if (total <= 100) return raw;
  const scaled = allocateLargestRemainder(100, BUDGET_KEYS.map((key) => raw[key]));
  return Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, scaled[index]]));
}

// Kasa ispod minimuma dize se na minimum; razlika se oduzima ostalim kasama srazmerno njihovom visku iznad minimuma.
function applyMinimumShares(sharesInput, minimums) {
  const shares = completeShares(sharesInput);
  const corrected = { ...shares };
  let deficit = 0;
  BUDGET_KEYS.forEach((key) => {
    if (corrected[key] < minimums[key]) {
      deficit += minimums[key] - corrected[key];
      corrected[key] = minimums[key];
    }
  });
  if (deficit === 0) return { shares: corrected, changed: false };
  const donors = BUDGET_KEYS.filter((key) => shares[key] > minimums[key]);
  const reductions = allocateLargestRemainder(deficit, donors.map((key) => corrected[key] - minimums[key]));
  donors.forEach((key, index) => {
    corrected[key] -= Math.min(reductions[index], corrected[key] - minimums[key]);
  });
  return { shares: corrected, changed: true };
}

function resolveBudgetPlan({ shares, balances, obligationItems, expectedIncome }) {
  const mandatory = sumMandatoryByBudget(obligationItems, balances);
  const minimums = resolveMinimumShares({ mandatory, balances, expectedIncome });
  return { mandatory, minimums, ...applyMinimumShares(shares, minimums) };
}

export { applyMinimumShares, resolveBudgetPlan, resolveMinimumShares, sumMandatoryByBudget };
