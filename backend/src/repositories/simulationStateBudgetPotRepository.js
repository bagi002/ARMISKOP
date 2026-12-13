import { all, run } from '../config/database.js';
import {
  BUDGET_KEYS,
  availableForExpense,
  completeShares,
  planExpenseDraw,
  resolveBudgetLabel,
  resolveExpenseBudget,
  splitIncomeByShares,
  STATE_BUDGET
} from '../../../shared/economy/index.js';
import { sumStateArmyBalances } from './armyBudget/armyBudgetPotRepository.js';
import { creditMilitaryIncomeToArmies, resolveMilitarySource } from './armyBudget/armyBudgetLedgerRepository.js';

const DRIFT_TOLERANCE = 0.005;

// null znaci da drzava nema kase (UN entitet): budzet se tada vodi samo kao ukupan iznos.
async function loadPotBalances(stateId) {
  const rows = await all('SELECT category, balance FROM simulation_state_budget_pots WHERE state_id = ?;', [stateId]);
  if (rows.length === 0) return null;
  const balances = Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
  rows.forEach((row) => { balances[row.category] = Number(row.balance) || 0; });
  return balances;
}

async function loadBudgetShares(stateId) {
  const rows = await all('SELECT category, percent FROM simulation_state_budget_shares WHERE state_id = ?;', [stateId]);
  return completeShares(rows.length ? Object.fromEntries(rows.map((row) => [row.category, Number(row.percent)])) : null);
}

async function saveBudgetShares(stateId, shares) {
  for (const key of BUDGET_KEYS) {
    await run(
      `INSERT INTO simulation_state_budget_shares (state_id, category, percent) VALUES (?, ?, ?)
       ON CONFLICT (state_id, category) DO UPDATE SET percent = excluded.percent;`,
      [stateId, key, shares[key]]
    );
  }
}

async function addToPots(stateId, deltas) {
  for (const [key, delta] of Object.entries(deltas)) {
    if (!delta) continue;
    await run(
      `INSERT INTO simulation_state_budget_pots (state_id, category, balance) VALUES (?, ?, ?)
       ON CONFLICT (state_id, category) DO UPDATE SET balance = balance + excluded.balance;`,
      [stateId, key, delta]
    );
  }
}

// Svako primanje drzave deli se po procentima kasa (poziva ga knjiga prihoda); vraca dijelove po kasama (null bez kasa).
async function creditIncomeToPots(stateId, amount) {
  if (!(await loadPotBalances(stateId))) return null;
  const parts = splitIncomeByShares(amount, await loadBudgetShares(stateId));
  await addToPots(stateId, parts);
  await creditMilitaryIncomeToArmies(stateId, parts[STATE_BUDGET.MILITARY]);
  return parts;
}

// Svaki rashod se skida iz svoje kase (poziva ga knjiga rashoda); obavezan rashod moze je ostaviti u minusu.
async function debitExpenseFromPots(stateId, expenseCategory, amount) {
  if (!(await loadPotBalances(stateId))) return;
  const draws = planExpenseDraw(await loadBudgetShares(stateId), expenseCategory, amount);
  await addToPots(stateId, Object.fromEntries(Object.entries(draws).map(([key, value]) => [key, -value])));
}

// Vojni rashod gleda budzet vojske (armyId) ili nerasporedjeni dio; reserve su obaveze koje moraju ostati (REQ-SW-384).
async function hasBudgetFor(stateId, expenseCategory, amount, { armyId = null, reserve = 0 } = {}) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return true;
  if (resolveExpenseBudget(expenseCategory) !== STATE_BUDGET.MILITARY) {
    return availableForExpense(balances, expenseCategory) + DRIFT_TOLERANCE >= Number(amount);
  }
  const source = await resolveMilitarySource(stateId, balances[STATE_BUDGET.MILITARY], armyId);
  return Math.max(0, source.balance - (Number(reserve) || 0)) + DRIFT_TOLERANCE >= Number(amount);
}

function budgetShortageMessage(expenseCategory, { armyName = null, available = null, obligations = null } = {}) {
  if (armyName) {
    const details = available === null ? '' : ` Raspolozivo ${formatAmount(available)} EUR, obaveze sledeceg obracuna ${formatAmount(obligations)} EUR.`;
    return `U budzetu vojske "${armyName}" nema dovoljno sredstava.${details}`;
  }
  if (resolveExpenseBudget(expenseCategory) === STATE_BUDGET.MILITARY) {
    return 'U nerasporedjenom dijelu kase "Vojska" nema dovoljno sredstava.';
  }
  return `U budzetu "${resolveBudgetLabel(resolveExpenseBudget(expenseCategory))}" nema dovoljno sredstava.`;
}

function formatAmount(value) {
  return (Math.round((Number(value) || 0) * 100) / 100).toLocaleString('de-DE');
}

// Promena budzeta mimo knjiga (zastita): razlika (visak ili manjak) deli se po procentima priliva.
async function syncStatePots(stateId) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return;
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  const drift = (Number(state?.starting_budget) || 0) - BUDGET_KEYS.reduce((sum, key) => sum + balances[key], 0);
  if (Math.abs(drift) < DRIFT_TOLERANCE) return;
  const shares = await loadBudgetShares(stateId);
  const parts = splitIncomeByShares(drift, shares);
  // Manjak nikad ne spusta kasu Vojska ispod zbira budzeta vojski; ostatak ide u najvecu drugu kasu (REQ-SW-739).
  const keep = await sumStateArmyBalances(stateId);
  const military = STATE_BUDGET.MILITARY;
  if (parts[military] < 0) {
    const limited = Math.min(0, Math.max(parts[military], keep - balances[military]));
    const rest = parts[military] - limited;
    const target = BUDGET_KEYS.filter((key) => key !== military).reduce((best, key) => (shares[key] > shares[best] ? key : best));
    parts[military] = limited;
    parts[target] += rest;
  }
  await addToPots(stateId, parts);
}

async function syncSimulationPots(simulationId) {
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  for (const row of rows) await syncStatePots(Number(row.id));
}

async function transferBetweenPots(stateId, fromKey, toKey, amount) {
  const balances = await loadPotBalances(stateId);
  if (!balances) throw new Error('Ova drzava nema podeljen budzet.');
  const available = fromKey === STATE_BUDGET.MILITARY
    ? (await resolveMilitarySource(stateId, balances[fromKey], null)).balance
    : balances[fromKey];
  if (Math.max(0, available) + DRIFT_TOLERANCE < amount) {
    const source = fromKey === STATE_BUDGET.MILITARY ? 'nerasporedjenom dijelu kase "Vojska"' : `budzetu "${resolveBudgetLabel(fromKey)}"`;
    throw new Error(`U ${source} nema dovoljno sredstava za prenos.`);
  }
  await addToPots(stateId, { [fromKey]: -amount, [toKey]: amount });
}

export {
  budgetShortageMessage,
  creditIncomeToPots,
  debitExpenseFromPots,
  hasBudgetFor,
  loadBudgetShares,
  loadPotBalances,
  saveBudgetShares,
  syncSimulationPots,
  syncStatePots,
  transferBetweenPots
};
