import { all, run } from '../config/database.js';
import {
  BUDGET_KEYS,
  availableForExpense,
  completeShares,
  isSharedExpense,
  planExpenseDraw,
  resolveBudgetLabel,
  resolveExpenseBudget,
  splitIncomeByShares,
  STATE_BUDGET
} from '../../../shared/economy/index.js';
import { bookPotIncome, takeFromBookedIncome } from './stateBudgetPotTurnLedger.js';
import { sumStateArmyBalances } from './armyBudget/armyBudgetPotRepository.js';
import { creditMilitaryIncomeToArmies, debitSharedExpenseFromArmies, resolveMilitarySource } from './armyBudget/armyBudgetLedgerRepository.js';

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

function sumValues(parts) {
  return Object.values(parts).reduce((sum, value) => sum + value, 0);
}

// Doprinos konfederaciji smanjuje ukupan budzet clanice tacno za iznos koji su kase stvarno platile, pa je ukupan budzet
// uvijek jednak zbiru kasa i syncStatePots nema razliku koju bi preraspodijelio. Konfederacija dobija isti iznos
// (placeno == primljeno), a isti iznos ide u knjigu rashoda clanice i prihoda konfederacije (REQ-SW-739).
async function debitStateBudget(stateId, amount) {
  if (!(amount > 0)) return;
  await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, stateId]);
  const { recordExpenseLedgerEntry } = await import('./simulationStateExpenseRepository.js');
  await recordExpenseLedgerEntry(stateId, 'confederation_contribution', amount);
  const [member] = await all(
    'SELECT confederation_state_id FROM simulation_confederation_members WHERE member_state_id = ?;', [stateId]
  );
  if (!member) return;
  const confederationId = Number(member.confederation_state_id);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, confederationId]);
  const { recordStateIncome } = await import('./simulationStateIncomeLedgerRepository.js');
  await recordStateIncome(confederationId, 'confederation_contribution', amount);
}

// Svako primanje drzave deli se po procentima kasa (poziva ga knjiga prihoda). Priliv svake kase se knjizi, a ako je
// doprinos konfederaciji vec naplacen prije njega, dio duga se odmah odbija (REQ-SW-739).
async function creditIncomeToPots(stateId, amount) {
  if (!(await loadPotBalances(stateId))) return;
  const parts = splitIncomeByShares(amount, await loadBudgetShares(stateId));
  await addToPots(stateId, parts);
  const settled = {};
  for (const key of BUDGET_KEYS) settled[key] = await bookPotIncome(stateId, key, parts[key]);
  await addToPots(stateId, Object.fromEntries(Object.entries(settled).map(([key, value]) => [key, -value])));
  await debitStateBudget(stateId, sumValues(settled));
  await creditMilitaryIncomeToArmies(stateId, parts[STATE_BUDGET.MILITARY]);
  await debitSharedExpenseFromArmies(stateId, settled[STATE_BUDGET.MILITARY]);
}

// Svaki rashod se skida iz svoje kase (poziva ga knjiga rashoda); obavezan rashod moze je ostaviti u minusu.
// Doprinos konfederaciji skida se sa svake kase i njenih vojski najvise do priliva koji je ta kasa u potezu stvarno
// knjizila, po procentima priliva; ostatak se odbija iz kasnijeg priliva istog poteza (REQ-SW-739).
async function debitExpenseFromPots(stateId, expenseCategory, amount) {
  if (!(await loadPotBalances(stateId))) return;
  const draws = planExpenseDraw(await loadBudgetShares(stateId), expenseCategory, amount);
  if (!isSharedExpense(expenseCategory)) {
    await addToPots(stateId, Object.fromEntries(Object.entries(draws).map(([key, value]) => [key, -value])));
    return;
  }
  const taken = {};
  for (const key of BUDGET_KEYS) taken[key] = await takeFromBookedIncome(stateId, key, draws[key]);
  await addToPots(stateId, Object.fromEntries(Object.entries(taken).map(([key, value]) => [key, -value])));
  await debitStateBudget(stateId, sumValues(taken));
  await debitSharedExpenseFromArmies(stateId, taken[STATE_BUDGET.MILITARY]);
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
