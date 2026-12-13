import { STATE_EXPENSE } from './stateExpensePolicy.js';
import { allocateLargestRemainder } from './largestRemainder.js';

// Budzeti drzave (REQ-SW-307): ukupni budzet je zbir kasa; svaka kasa se puni procentom primanja.
const STATE_BUDGET = Object.freeze({
  MILITARY: 'military',
  EDUCATION: 'education',
  INDUSTRY: 'industry',
  INFRASTRUCTURE: 'infrastructure',
  FOREIGN: 'foreign'
});

const STATE_BUDGET_CATEGORIES = Object.freeze([
  { key: STATE_BUDGET.MILITARY, label: 'Vojska' },
  { key: STATE_BUDGET.EDUCATION, label: 'Obrazovanje' },
  { key: STATE_BUDGET.INDUSTRY, label: 'Industrija' },
  { key: STATE_BUDGET.INFRASTRUCTURE, label: 'Infrastruktura' },
  { key: STATE_BUDGET.FOREIGN, label: 'Spoljne obaveze, UN i krediti' }
]);

const BUDGET_KEYS = STATE_BUDGET_CATEGORIES.map((entry) => entry.key);

const DEFAULT_BUDGET_SHARES = Object.freeze({
  military: 35, education: 15, industry: 20, infrastructure: 15, foreign: 15
});

const EXPENSE_BUDGET = Object.freeze({
  [STATE_EXPENSE.WEAPON_PROCUREMENT]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.WEAPON_PURCHASE]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.WEAPON_MODERNIZATION]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.ARMY_UPKEEP]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.SOLDIER_SALARY]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.AIR_BASE_CONSTRUCTION]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.AIR_BASE_UPKEEP]: STATE_BUDGET.MILITARY,
  [STATE_EXPENSE.UNIVERSITY_INVESTMENT]: STATE_BUDGET.EDUCATION,
  [STATE_EXPENSE.UNIVERSITY_UPKEEP]: STATE_BUDGET.EDUCATION,
  [STATE_EXPENSE.FACTORY_INVESTMENT]: STATE_BUDGET.INDUSTRY,
  [STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT]: STATE_BUDGET.INFRASTRUCTURE,
  [STATE_EXPENSE.UN_TAX]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.UN_FINE]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.UN_CONTRIBUTION]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.BUDGET_TRANSFER]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.EMBASSY_INVESTMENT]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.CONFEDERATION_CONTRIBUTION]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.WAR_REPARATIONS]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.PEACE_TRIBUTE]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.PEACE_PAYMENT]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.IMF_LOAN_REPAYMENT]: STATE_BUDGET.FOREIGN,
  [STATE_EXPENSE.STATE_CREDIT_REPAYMENT]: STATE_BUDGET.FOREIGN
});

function isStateBudgetKey(key) {
  return BUDGET_KEYS.includes(key);
}

function resolveExpenseBudget(expenseCategory) {
  return EXPENSE_BUDGET[expenseCategory] ?? STATE_BUDGET.FOREIGN;
}

function resolveBudgetLabel(key) {
  return STATE_BUDGET_CATEGORIES.find((entry) => entry.key === key)?.label ?? key;
}

function completeShares(shares) {
  return Object.fromEntries(BUDGET_KEYS.map((key) => [key, Number(shares?.[key] ?? DEFAULT_BUDGET_SHARES[key]) || 0]));
}

// Procenti su celi brojevi 0-100 ciji je zbir tacno 100.
function validateBudgetShares(input) {
  const shares = Object.fromEntries(BUDGET_KEYS.map((key) => [key, Number(input?.[key])]));
  const invalid = BUDGET_KEYS.find((key) => !Number.isInteger(shares[key]) || shares[key] < 0 || shares[key] > 100);
  if (invalid) return { error: `Procenat za "${resolveBudgetLabel(invalid)}" mora biti ceo broj od 0 do 100.` };
  const total = BUDGET_KEYS.reduce((sum, key) => sum + shares[key], 0);
  if (total !== 100) return { error: `Zbir procenata mora biti 100 (sada ${total}).` };
  return { shares };
}

function largestShareKey(shares) {
  return BUDGET_KEYS.reduce((best, key) => (shares[key] > shares[best] ? key : best), BUDGET_KEYS[0]);
}

// Iznos se deli po procentima; zaokruzivanje na cente, ostatak ide u kasu sa najvecim procentom da zbir bude tacan.
// Radi i za negativan iznos (manjak budzeta mimo knjiga deli se srazmerno istim procentima).
function splitIncomeByShares(amount, shares) {
  const value = Number(amount) || 0;
  const complete = completeShares(shares);
  const parts = Object.fromEntries(BUDGET_KEYS.map((key) => [key, Math.round(value * complete[key]) / 100]));
  const assigned = BUDGET_KEYS.reduce((sum, key) => sum + parts[key], 0);
  const target = largestShareKey(complete);
  parts[target] = Math.round((parts[target] + value - assigned) * 100) / 100;
  return parts;
}

// Doprinos konfederaciji je procenat bruto prihoda koji se deli po svim kasama, pa se i placa iz svih kasa (REQ-SW-739).
const SHARED_EXPENSES = Object.freeze([STATE_EXPENSE.CONFEDERATION_CONTRIBUTION]);

function isSharedExpense(expenseCategory) {
  return SHARED_EXPENSES.includes(expenseCategory);
}

// Iznos se deli srazmerno pozitivnim stanjima kasa, na cente, tako da zbir bude tacno iznos.
// Bez ijedne kase u plusu rashod ostaje u svojoj kasi (Spoljne obaveze) kao i ranije.
function splitExpenseAcrossPots(balances, expenseCategory, amount) {
  const value = Math.max(0, Math.round((Number(amount) || 0) * 100));
  const weights = BUDGET_KEYS.map((key) => Math.max(0, Number(balances?.[key]) || 0));
  if (value === 0 || weights.every((weight) => weight <= 0)) {
    return { [resolveExpenseBudget(expenseCategory)]: value / 100 };
  }
  const cents = allocateLargestRemainder(value, weights);
  return Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, cents[index] / 100]).filter(([, part]) => part > 0));
}

// Rashod se placa iz svoje kase (doprinos konfederaciji iz svih); obavezan rashod koji kasa ne pokriva ostavlja je u minusu.
function planExpenseDraw(balances, expenseCategory, amount) {
  if (isSharedExpense(expenseCategory)) return splitExpenseAcrossPots(balances, expenseCategory, amount);
  return { [resolveExpenseBudget(expenseCategory)]: Math.max(0, Number(amount) || 0) };
}

function availableForExpense(balances, expenseCategory) {
  if (isSharedExpense(expenseCategory)) {
    return BUDGET_KEYS.reduce((sum, key) => sum + Math.max(0, Number(balances[key]) || 0), 0);
  }
  return Math.max(0, Number(balances[resolveExpenseBudget(expenseCategory)]) || 0);
}

export {
  BUDGET_KEYS,
  DEFAULT_BUDGET_SHARES,
  STATE_BUDGET,
  STATE_BUDGET_CATEGORIES,
  availableForExpense,
  completeShares,
  isSharedExpense,
  isStateBudgetKey,
  planExpenseDraw,
  resolveBudgetLabel,
  resolveExpenseBudget,
  splitExpenseAcrossPots,
  splitIncomeByShares,
  validateBudgetShares
};
