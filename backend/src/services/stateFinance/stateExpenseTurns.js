import {
  buildStateExpenseBreakdown,
  buildStateExpenseGroups,
  groupStateExpenseRows,
  sumStateExpenseAmounts
} from '../../../../shared/economy/stateExpensePolicy.js';
import { findExpenseLedgerSinceTurn, listStateExpenseRows } from '../../repositories/simulationStateExpenseRepository.js';
import { listStateTurnIncomeRows } from '../../repositories/simulationStateFinanceReadRepository.js';
import { NEXT_TURN_MONTH_INCREMENT } from '../../repositories/simulationTurnMutationsRepository.js';

function resolveTurnDate(simulation, turnNumber) {
  const absoluteMonth = simulation.currentYear * 12 + (simulation.currentMonth - 1)
    - (simulation.turnNumber - turnNumber) * NEXT_TURN_MONTH_INCREMENT;
  return { year: Math.floor(absoluteMonth / 12), month: (absoluteMonth % 12) + 1 };
}

function mergeForecast(booked, forecastAmounts) {
  const merged = { ...booked };
  Object.entries(forecastAmounts ?? {}).forEach(([key, amount]) => { merged[key] = (merged[key] ?? 0) + amount; });
  return merged;
}

function buildTurnSummary({ simulation, turnNumber, sinceTurn, amountsByTurn, incomeByTurn, estimatedIncome, forecastAmounts }) {
  const isInProgress = turnNumber === simulation.turnNumber;
  const booked = amountsByTurn.get(turnNumber) ?? {};
  const amounts = isInProgress ? mergeForecast(booked, forecastAmounts) : booked;
  const previousAmounts = turnNumber - 1 >= sinceTurn ? amountsByTurn.get(turnNumber - 1) ?? {} : null;
  const total = sumStateExpenseAmounts(amounts);
  const recordedIncome = incomeByTurn.get(turnNumber);
  const income = isInProgress ? estimatedIncome : recordedIncome ?? null;
  const categories = buildStateExpenseBreakdown(amounts, previousAmounts);
  return {
    turnNumber,
    ...resolveTurnDate(simulation, turnNumber),
    isInProgress,
    hasData: turnNumber >= 0 && turnNumber >= sinceTurn,
    total,
    previousTotal: previousAmounts ? sumStateExpenseAmounts(previousAmounts) : null,
    income,
    isIncomeEstimate: isInProgress,
    balance: income === null ? null : income - total,
    estimated: isInProgress ? forecastAmounts ?? {} : {},
    categories,
    groups: buildStateExpenseGroups(categories)
  };
}

// Rashodi drzave za potez u toku (sa procenom placanja obracuna), poslednji obracunati potez i potez pre njega
// (REQ-SW-263, REQ-SW-269). Potez pre uvodjenja evidencije (sinceTurn) nema podatke (hasData = false).
async function buildStateExpenseTurns(simulation, stateId, estimatedIncome, forecastAmounts = {}) {
  const currentTurn = simulation.turnNumber;
  const firstTurn = Math.max(0, currentTurn - 3);
  const sinceTurn = await findExpenseLedgerSinceTurn(simulation.id);
  const amountsByTurn = groupStateExpenseRows(await listStateExpenseRows(stateId, firstTurn, currentTurn));
  const incomeRows = await listStateTurnIncomeRows(stateId, firstTurn, currentTurn);
  const incomeByTurn = new Map(incomeRows
    .filter((row) => row.income !== null && row.income !== undefined)
    .map((row) => [Number(row.turn_number), Number(row.income)]));
  const context = { simulation, sinceTurn, amountsByTurn, incomeByTurn, estimatedIncome, forecastAmounts };
  return {
    ledgerSinceTurn: sinceTurn,
    current: buildTurnSummary({ ...context, turnNumber: currentTurn }),
    last: buildTurnSummary({ ...context, turnNumber: currentTurn - 1 }),
    previous: buildTurnSummary({ ...context, turnNumber: currentTurn - 2 })
  };
}

export { buildStateExpenseTurns, buildTurnSummary, resolveTurnDate };
