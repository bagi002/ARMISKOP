import { buildStateExpenseBreakdown, buildStateExpenseGroups } from '../../../../shared/economy/stateExpensePolicy.js';
import { buildStateIncomeBreakdown, buildStateIncomeGroups } from '../../../../shared/economy/stateIncomePolicy.js';
import { groupLedgerRows, sumLedgerAmounts } from '../../../../shared/economy/stateLedgerPolicy.js';
import { findExpenseLedgerSinceTurn, listStateExpenseRows } from '../../repositories/simulationStateExpenseRepository.js';
import { findIncomeLedgerSinceTurn, listStateIncomeRows } from '../../repositories/simulationStateIncomeLedgerRepository.js';
import { NEXT_TURN_MONTH_INCREMENT } from '../../repositories/simulationTurnMutationsRepository.js';
import { resolveTurnDate } from './stateExpenseTurns.js';

const TURNS_PER_YEAR = Math.max(1, Math.round(12 / NEXT_TURN_MONTH_INCREMENT));
// Tekuca, prethodna i godina pre nje (za poredjenje prethodne godine).
const YEARS_LOADED = 3;

const LEDGERS = {
  income: { breakdown: buildStateIncomeBreakdown, groups: buildStateIncomeGroups },
  expense: { breakdown: buildStateExpenseBreakdown, groups: buildStateExpenseGroups }
};

function mergeAmounts(target, source) {
  Object.entries(source ?? {}).forEach(([key, amount]) => { target[key] = (target[key] ?? 0) + amount; });
  return target;
}

// Potezi godine sa evidencijom; slot je redni broj poteza u godini (po mesecu), za poredjenje istog perioda.
function listYearTurns(context, year) {
  const { simulation, sinceTurn, firstTurn } = context;
  const turns = [];
  for (let turnNumber = firstTurn; turnNumber <= simulation.turnNumber; turnNumber += 1) {
    const date = resolveTurnDate(simulation, turnNumber);
    if (date.year === year && turnNumber >= sinceTurn) {
      turns.push({ turnNumber, slot: Math.floor((date.month - 1) / NEXT_TURN_MONTH_INCREMENT) });
    }
  }
  return turns;
}

function sumTurns(context, turns, withForecast) {
  const amounts = {};
  turns.forEach(({ turnNumber }) => {
    mergeAmounts(amounts, context.amountsByTurn.get(turnNumber));
    if (withForecast && turnNumber === context.simulation.turnNumber) mergeAmounts(amounts, context.forecastAmounts);
  });
  return amounts;
}

// Tekuca godina se poredi sa istim periodom prosle godine (isti potezi u godini), a zavrsena sa celom godinom pre.
function buildYearLedger(context, year) {
  const isInProgress = year === context.simulation.currentYear;
  const turns = listYearTurns(context, year);
  const slots = new Set(turns.map((turn) => turn.slot));
  const previousTurns = listYearTurns(context, year - 1).filter((turn) => !isInProgress || slots.has(turn.slot));
  const amounts = sumTurns(context, turns, isInProgress);
  const previousAmounts = previousTurns.length > 0 ? sumTurns(context, previousTurns, false) : null;
  const ledger = LEDGERS[context.kind];
  const categories = ledger.breakdown(amounts, previousAmounts);
  return {
    year,
    isInProgress,
    hasData: turns.length > 0,
    turnCount: turns.length,
    turnsInYear: TURNS_PER_YEAR,
    firstTurn: turns[0]?.turnNumber ?? null,
    lastTurn: turns[turns.length - 1]?.turnNumber ?? null,
    comparison: isInProgress ? 'same_period' : 'previous_year',
    total: sumLedgerAmounts(amounts),
    previousTotal: previousAmounts ? sumLedgerAmounts(previousAmounts) : null,
    estimated: isInProgress ? context.forecastAmounts : {},
    categories,
    groups: ledger.groups(categories)
  };
}

function buildKindYears(simulation, kind, rows, sinceTurn, forecastAmounts) {
  const context = {
    simulation,
    kind,
    sinceTurn,
    firstTurn: Math.max(0, simulation.turnNumber - TURNS_PER_YEAR * YEARS_LOADED),
    amountsByTurn: groupLedgerRows(rows),
    forecastAmounts: forecastAmounts ?? {}
  };
  return [buildYearLedger(context, simulation.currentYear), buildYearLedger(context, simulation.currentYear - 1)];
}

// Prihodi i rashodi drzave po godinama: tekuca godina (knjizeno + procena obracuna poteza u toku) i prethodna
// godina, po grupama i stavkama (REQ-SW-273).
async function buildStateYearLedgers(simulation, stateId, { incomeForecast, expenseForecast }) {
  const fromTurn = Math.max(0, simulation.turnNumber - TURNS_PER_YEAR * YEARS_LOADED);
  const incomeRows = await listStateIncomeRows(stateId, fromTurn, simulation.turnNumber);
  const expenseRows = await listStateExpenseRows(stateId, fromTurn, simulation.turnNumber);
  return {
    income: buildKindYears(simulation, 'income', incomeRows, await findIncomeLedgerSinceTurn(simulation.id), incomeForecast),
    expense: buildKindYears(simulation, 'expense', expenseRows, await findExpenseLedgerSinceTurn(simulation.id), expenseForecast)
  };
}

export { buildStateYearLedgers };
