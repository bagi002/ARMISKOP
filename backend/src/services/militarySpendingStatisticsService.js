import { buildMilitarySpendingYear } from '../models/militarySpendingYearModel.js';
import { loadMilitaryExpenseTotals } from '../repositories/simulationMilitarySpendingRepository.js';
import { findExpenseLedgerSinceTurn } from '../repositories/simulationStateExpenseRepository.js';
import { NEXT_TURN_MONTH_INCREMENT } from '../repositories/simulationTurnMutationsRepository.js';

const TURNS_PER_YEAR = Math.max(1, Math.round(12 / NEXT_TURN_MONTH_INCREMENT));

// Izdvajanja za vojsku u prethodnoj završenoj godini za karticu Statistika (REQ-SW-1100..1102).
// stateRows su snimci zatvorenih poteza (listStateTurnStats), pa godina u toku nikad ne ulazi u zbir.
async function loadMilitarySpendingYear(simulationId, turn, stateRows) {
  const year = Number(turn?.year ?? 0) - 1;
  const yearTurns = stateRows.filter((row) => Number(row.year) === year).map((row) => Number(row.turn_number));
  const militaryByTurn = yearTurns.length > 0
    ? await loadMilitaryExpenseTotals(simulationId, Math.min(...yearTurns), Math.max(...yearTurns))
    : new Map();
  return buildMilitarySpendingYear({
    currentYear: turn?.year ?? 0,
    turnsInYear: TURNS_PER_YEAR,
    stateRows,
    militaryByTurn,
    ledgerSince: await findExpenseLedgerSinceTurn(simulationId)
  });
}

export { loadMilitarySpendingYear };
