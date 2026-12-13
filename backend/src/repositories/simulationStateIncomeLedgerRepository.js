import { all, run } from '../config/database.js';
import { isStateIncomeCategory } from '../../../shared/economy/stateIncomePolicy.js';
import { creditIncomeToPots } from './simulationStateBudgetPotRepository.js';

// Prihod se knjizi u potez koji je u toku u trenutku uplate (REQ-SW-265), isto kao rashod:
// redovni prihodi obracuna pripadaju potezu koji se zatvara.
async function recordStateIncome(stateId, category, amount) {
  const value = Number(amount);
  if (!isStateIncomeCategory(category)) throw new Error(`Nepoznata kategorija prihoda: ${category}`);
  if (!Number.isFinite(value) || value <= 0) return;
  await run(
    `INSERT INTO simulation_state_turn_incomes (simulation_id, state_id, turn_number, category, amount)
     SELECT s.simulation_id, s.id, COALESCE(sim.turn_number, 0), ?, ?
     FROM simulation_states s INNER JOIN simulations sim ON sim.id = s.simulation_id
     WHERE s.id = ?
     ON CONFLICT (state_id, turn_number, category) DO UPDATE SET amount = amount + excluded.amount;`,
    [category, value, stateId]
  );
  await creditIncomeToPots(stateId, value);
}

async function recordStateIncomeAmounts(stateId, amounts) {
  for (const [category, amount] of Object.entries(amounts)) await recordStateIncome(stateId, category, amount);
}

async function listStateIncomeRows(stateId, fromTurn, toTurn) {
  const rows = await all(
    `SELECT turn_number, category, amount FROM simulation_state_turn_incomes
     WHERE state_id = ? AND turn_number BETWEEN ? AND ? ORDER BY turn_number ASC;`,
    [stateId, fromTurn, toTurn]
  );
  return rows.map((row) => ({ turnNumber: Number(row.turn_number), category: row.category, amount: Number(row.amount) }));
}

async function findIncomeLedgerSinceTurn(simulationId) {
  const [row] = await all('SELECT income_ledger_since_turn FROM simulations WHERE id = ?;', [simulationId]);
  return row?.income_ledger_since_turn === null || row?.income_ledger_since_turn === undefined
    ? 0
    : Number(row.income_ledger_since_turn);
}

export { findIncomeLedgerSinceTurn, listStateIncomeRows, recordStateIncome, recordStateIncomeAmounts };
