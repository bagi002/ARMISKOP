import { buildStateIncomeBreakdown, buildStateIncomeGroups } from '../../../../shared/economy/stateIncomePolicy.js';
import { groupLedgerRows, sumLedgerAmounts } from '../../../../shared/economy/stateLedgerPolicy.js';
import { findIncomeLedgerSinceTurn, listStateIncomeRows } from '../../repositories/simulationStateIncomeLedgerRepository.js';
import { resolveTurnDate } from './stateExpenseTurns.js';

function mergeAmounts(left, right) {
  const merged = { ...left };
  Object.entries(right).forEach(([key, amount]) => { merged[key] = (merged[key] ?? 0) + amount; });
  return merged;
}

// Potez u toku: uplate vec knjizene u potezu + procena priliva koji se knjize pri obracunu.
function resolveTurnAmounts({ simulation, turnNumber, amountsByTurn, forecastAmounts }) {
  const booked = amountsByTurn.get(turnNumber) ?? {};
  return turnNumber === simulation.turnNumber ? mergeAmounts(booked, forecastAmounts) : booked;
}

function buildIncomeTurn(context, turnNumber) {
  const { simulation, sinceTurn, forecastAmounts } = context;
  const isInProgress = turnNumber === simulation.turnNumber;
  const amounts = resolveTurnAmounts({ ...context, turnNumber });
  const previousAmounts = turnNumber - 1 >= sinceTurn ? resolveTurnAmounts({ ...context, turnNumber: turnNumber - 1 }) : null;
  const categories = buildStateIncomeBreakdown(amounts, previousAmounts);
  return {
    turnNumber,
    ...resolveTurnDate(simulation, turnNumber),
    isInProgress,
    hasData: turnNumber >= 0 && turnNumber >= sinceTurn,
    total: sumLedgerAmounts(amounts),
    previousTotal: previousAmounts ? sumLedgerAmounts(previousAmounts) : null,
    estimated: isInProgress ? forecastAmounts : {},
    categories,
    groups: buildStateIncomeGroups(categories)
  };
}

// Prihodi drzave za potez u toku (sa procenom priliva obracuna), poslednji obracunati potez i potez pre njega
// (REQ-SW-265, REQ-SW-269). forecastAmounts: { kategorija: iznos } iz buildStateIncomeForecast.
async function buildStateIncomeTurns(simulation, stateId, forecastAmounts) {
  const currentTurn = simulation.turnNumber;
  const context = {
    simulation,
    sinceTurn: await findIncomeLedgerSinceTurn(simulation.id),
    amountsByTurn: groupLedgerRows(await listStateIncomeRows(stateId, Math.max(0, currentTurn - 3), currentTurn)),
    forecastAmounts
  };
  return {
    ledgerSinceTurn: context.sinceTurn,
    current: buildIncomeTurn(context, currentTurn),
    last: buildIncomeTurn(context, currentTurn - 1),
    previous: buildIncomeTurn(context, currentTurn - 2)
  };
}

export { buildStateIncomeTurns };
