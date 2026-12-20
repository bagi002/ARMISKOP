import { buildMilitarySpendingByTurn } from '../models/militarySpendingSeriesModel.js';
import { loadMilitaryExpenseTotals } from '../repositories/simulationMilitarySpendingRepository.js';
import { NEXT_TURN_MONTH_INCREMENT } from '../repositories/simulationTurnMutationsRepository.js';

const TURNS_PER_YEAR = Math.max(1, Math.round(12 / NEXT_TURN_MONTH_INCREMENT));

// Izdvajanja za vojsku u posljednjih 12 mjeseci za svaki zatvoreni potez (REQ-SW-1294).
async function loadMilitarySpendingByTurn(simulationId, currentTurn, stateRows, ledgerSince) {
  const militaryByTurn = currentTurn > 0 ? await loadMilitaryExpenseTotals(simulationId, 0, currentTurn - 1) : new Map();
  return buildMilitarySpendingByTurn(stateRows, militaryByTurn, { turnsPerYear: TURNS_PER_YEAR, ledgerSince });
}

export { TURNS_PER_YEAR, loadMilitarySpendingByTurn };
