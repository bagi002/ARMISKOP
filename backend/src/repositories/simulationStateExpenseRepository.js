import { all, run } from '../config/database.js';
import { STATE_EXPENSE, isStateExpenseCategory } from '../../../shared/economy/stateExpensePolicy.js';
import { debitExpenseFromPots, loadPotBalances } from './simulationStateBudgetPotRepository.js';
import { chargeArmyBudget } from './armyBudget/armyBudgetLedgerRepository.js';

// Rashod se knjizi u potez koji je u toku u trenutku placanja (REQ-SW-262). Obracun poteza knjizi
// pre pomeranja broja poteza, pa rashodi obracuna pripadaju potezu koji se zatvara; rate nabavke
// se placaju posle pomeranja i pripadaju novom potezu. Vojni rashod sa armyId placa se i iz budzeta
// te vojske (REQ-SW-383); bez vojske ide na nerasporedjeni dio kase Vojska.
async function recordExpenseLedgerEntry(stateId, category, value) {
  await run(
    `INSERT INTO simulation_state_turn_expenses (simulation_id, state_id, turn_number, category, amount)
     SELECT s.simulation_id, s.id, COALESCE(sim.turn_number, 0), ?, ?
     FROM simulation_states s INNER JOIN simulations sim ON sim.id = s.simulation_id
     WHERE s.id = ?
     ON CONFLICT (state_id, turn_number, category) DO UPDATE SET amount = amount + excluded.amount;`,
    [category, value, stateId]
  );
}

async function recordStateExpense(stateId, category, amount, { armyId = null } = {}) {
  const value = Number(amount);
  if (!isStateExpenseCategory(category)) throw new Error(`Nepoznata kategorija rashoda: ${category}`);
  if (!Number.isFinite(value) || value <= 0) return;
  // Doprinos konfederaciji uz kase knjizi se po stvarnom placanju kasa (REQ-SW-739), ne u punom planiranom iznosu.
  const paidByPots = category === STATE_EXPENSE.CONFEDERATION_CONTRIBUTION && Boolean(await loadPotBalances(stateId));
  if (!paidByPots) await recordExpenseLedgerEntry(stateId, category, value);
  await debitExpenseFromPots(stateId, category, value);
  if (armyId) await chargeArmyBudget(stateId, armyId, category, value);
}

async function listStateExpenseRows(stateId, fromTurn, toTurn) {
  const rows = await all(
    `SELECT turn_number, category, amount FROM simulation_state_turn_expenses
     WHERE state_id = ? AND turn_number BETWEEN ? AND ? ORDER BY turn_number ASC;`,
    [stateId, fromTurn, toTurn]
  );
  return rows.map((row) => ({ turnNumber: Number(row.turn_number), category: row.category, amount: Number(row.amount) }));
}

async function findExpenseLedgerSinceTurn(simulationId) {
  const [row] = await all('SELECT expense_ledger_since_turn FROM simulations WHERE id = ?;', [simulationId]);
  return row?.expense_ledger_since_turn === null || row?.expense_ledger_since_turn === undefined
    ? 0
    : Number(row.expense_ledger_since_turn);
}

export { findExpenseLedgerSinceTurn, listStateExpenseRows, recordExpenseLedgerEntry, recordStateExpense };
