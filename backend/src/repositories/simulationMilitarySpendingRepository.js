import { all } from '../config/database.js';
import { MILITARY_EXPENSE_CATEGORIES } from '../models/militarySpendingSeriesModel.js';

// Map("stateId:turn" -> zbir vojnih rashoda poteza) za poteze fromTurn..toTurn (REQ-SW-1101, REQ-SW-1294).
async function loadMilitaryExpenseTotals(simulationId, fromTurn, toTurn) {
  const placeholders = MILITARY_EXPENSE_CATEGORIES.map(() => '?').join(', ');
  const rows = await all(
    `SELECT state_id, turn_number, SUM(amount) AS amount FROM simulation_state_turn_expenses
     WHERE simulation_id = ? AND turn_number BETWEEN ? AND ? AND category IN (${placeholders})
     GROUP BY state_id, turn_number;`,
    [simulationId, fromTurn, toTurn, ...MILITARY_EXPENSE_CATEGORIES]
  );
  return new Map(rows.map((row) => [`${Number(row.state_id)}:${Number(row.turn_number)}`, Number(row.amount ?? 0)]));
}

export { loadMilitaryExpenseTotals };
