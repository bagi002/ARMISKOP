import { STATE_BUDGET } from '../economy/stateBudgetPolicy.js';

// Novac vlade u egzilu (REQ-SW-761, Issue #113): bez teritorije nema skola ni fabrika, pa novac u tim kasama lezi.
// Ide Vojsci (gerila i ustanak), a manji dio Infrastrukturi (rast nase nacije u jurisdikciji, REQ-SW-707).
const EXILE_INFRASTRUCTURE_SHARE = 0.25;
const EXILE_OBLIGATION_TURNS = 4;

const cents = (value) => Math.floor(Math.max(0, value) * 100) / 100;

// balances i mandatoryNext po kasi; vraca [{ from, to, amount }].
function planExileBudgetTransfers({ balances = {}, mandatoryNext = {} } = {}) {
  return [STATE_BUDGET.EDUCATION, STATE_BUDGET.INDUSTRY, STATE_BUDGET.FOREIGN].flatMap((from) => {
    const reserve = Math.max(0, Number(mandatoryNext[from]) || 0) * EXILE_OBLIGATION_TURNS;
    const idle = cents((Number(balances[from]) || 0) - reserve);
    if (idle < 1) return [];
    const growth = cents(idle * EXILE_INFRASTRUCTURE_SHARE);
    return [
      { from, to: STATE_BUDGET.MILITARY, amount: cents(idle - growth) },
      { from, to: STATE_BUDGET.INFRASTRUCTURE, amount: growth }
    ].filter((entry) => entry.amount > 0);
  });
}

export { EXILE_INFRASTRUCTURE_SHARE, EXILE_OBLIGATION_TURNS, planExileBudgetTransfers };
