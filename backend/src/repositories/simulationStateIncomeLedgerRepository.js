import { all, run } from '../config/database.js';
import { isStateIncomeCategory } from '../../../shared/economy/stateIncomePolicy.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { roundCents } from '../../../shared/economy/armyBudgetPolicy.js';
import { creditIncomeToPots } from './simulationStateBudgetPotRepository.js';
import { addForeignContributionBase, findForeignContributionBase } from './stateBudgetPotTurnLedger.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';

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
  const parts = await creditIncomeToPots(stateId, value);
  if (parts && CONTRIBUTION_BASE.has(category)) await payConfederationContribution(stateId, parts.foreign);
}

// Clanica konfederacije daje contribution_percent priliva koji je u potezu stvarno knjizen kasi Spoljne obaveze; placa
// ga samo ta kasa, a konfederacija dobija tacno placeni iznos (budzet, rashod clanice == prihod konfederacije), REQ-SW-739.
// Placa se po kumulativnom iznosu poteza, pa zbir doprinosa je procenat ukupnog priliva te kase.
const CONTRIBUTION_BASE = new Set(['territory_income', 'city_tax', 'factory_profit', 'diaspora_tax']);

async function payConfederationContribution(stateId, foreignInflow) {
  if (!(foreignInflow > 0)) return;
  const [member] = await all(
    'SELECT confederation_state_id, contribution_percent FROM simulation_confederation_members WHERE member_state_id = ?;',
    [stateId]
  );
  if (!member) return;
  await addForeignContributionBase(stateId, { income: foreignInflow });
  const base = await findForeignContributionBase(stateId);
  const due = roundCents(base.income * (Number(member.contribution_percent) || 0) / 100 - base.deducted);
  if (!(due > 0)) return;
  const confederationId = Number(member.confederation_state_id);
  await addForeignContributionBase(stateId, { deducted: due });
  await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [due, stateId]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [due, confederationId]);
  await recordStateExpense(stateId, STATE_EXPENSE.CONFEDERATION_CONTRIBUTION, due);
  await recordStateIncome(confederationId, 'confederation_contribution', due);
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
