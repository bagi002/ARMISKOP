import { roundToHundred } from '../../../../shared/confederation/index.js';
import { BUDGET_KEYS, resolveExpenseBudget } from '../../../../shared/economy/stateBudgetPolicy.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { findExpenseLedgerSinceTurn, listStateExpenseRows } from '../../repositories/simulationStateExpenseRepository.js';

// Pregled stvarnog ulaganja republike po kasama u posljednja 4 poteza (REQ-SW-1344, Issue #851).
const SPENDING_WINDOW_TURNS = 4;

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function emptyByPot() {
  return Object.fromEntries(BUDGET_KEYS.map((key) => [key, 0]));
}

async function loadExpenseSinceTurn(simulationId) {
  return findExpenseLedgerSinceTurn(simulationId);
}

// Vraca { fromTurn, toTurn, turnCount, total, byPot, shares, balances } za jednu republiku.
async function loadMemberActualSpending(stateId, turnNumber, sinceTurn = 0) {
  const toTurn = Math.max(0, Number(turnNumber) || 0);
  const fromTurn = Math.max(Number(sinceTurn) || 0, toTurn - (SPENDING_WINDOW_TURNS - 1));
  const balances = (await loadPotBalances(stateId)) ?? emptyByPot();
  if (toTurn < fromTurn) {
    return { fromTurn, toTurn, turnCount: 0, total: 0, byPot: emptyByPot(), shares: emptyByPot(), balances };
  }
  const rows = await listStateExpenseRows(stateId, fromTurn, toTurn);
  const byPot = emptyByPot();
  rows.forEach((row) => {
    const pot = resolveExpenseBudget(row.category);
    byPot[pot] = round2((byPot[pot] ?? 0) + (Number(row.amount) || 0));
  });
  const total = round2(BUDGET_KEYS.reduce((sum, key) => sum + byPot[key], 0));
  const shares = total > 0 ? (roundToHundred(byPot) ?? emptyByPot()) : emptyByPot();
  return {
    fromTurn,
    toTurn,
    turnCount: toTurn - fromTurn + 1,
    total,
    byPot,
    shares,
    balances: Object.fromEntries(BUDGET_KEYS.map((key) => [key, round2(balances[key])]))
  };
}

export { SPENDING_WINDOW_TURNS, loadExpenseSinceTurn, loadMemberActualSpending };
