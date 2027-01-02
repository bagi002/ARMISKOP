import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { normalizeStateBudgetTransferRow } from '../../models/stateBudgetTransferModel.js';
import { listSimulationStateBudgetTransferRows } from '../../repositories/simulationStateBudgetTransferReadRepository.js';
import { summarizeDebts } from '../../models/stateFinanceModel.js';
import { syncStatePots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';
import { buildStateArmyUpkeepBreakdown } from '../../repositories/simulationArmyUpkeepBreakdownRepository.js';
import { sumStateUnPayments } from '../../repositories/simulationStateFinanceReadRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { presentStateBudgets } from './stateBudgetPlanService.js';
import { buildEconomySuggestions } from './economySuggestionService.js';
import { loadStateDebts } from './stateDebtsLoader.js';
import { buildStateExpenseTurns } from './stateExpenseTurns.js';
import { buildStateIncomeForecast, toAmounts } from './stateIncomeForecast.js';
import { buildStateIncomeTurns } from './stateIncomeTurns.js';
import { buildStateObligationForecast, buildStateUnStatus } from './stateObligationForecast.js';
import { buildStateYearLedgers } from './stateYearLedgers.js';
import { buildLastTurnActions } from './stateLastTurnActions.js';
import { buildMinisterInvestmentForecast } from './ministerInvestmentForecast.js';
import { listConfederationMemberRows } from '../../repositories/confederation/confederationMemberAdminRepository.js';
import { resolvePercentageContribution } from '../territoryIncomePolicy.js';

function presentConfederationMembers(members, turnIncomes) {
  return members.map((member) => {
    const estimatedGrossIncome = Number(turnIncomes.incomes.get(member.stateId)?.grossIncome ?? 0);
    const estimatedContribution = resolvePercentageContribution(estimatedGrossIncome, member.contributionPercent);
    return {
      ...member,
      estimatedGrossIncome,
      estimatedContribution
    };
  });
}

// Kartica "Ekonomija" na stranici drzave (REQ-SW-263..265, REQ-SW-269, REQ-SW-273): prihodi i rashodi po potezima
// i po godinama (tekuci potez sa procenom obracuna), prilivi i odlivi sledeceg obracuna, krediti, UN i odrzavanje.
async function getStateFinanceRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  await runExclusive(() => syncStatePots(state.id));
  const turnIncomes = await loadStateTurnIncomes(simulation.id);
  const estimatedIncome = turnIncomes.incomes.get(state.id)?.grossIncome ?? null;
  const debts = await loadStateDebts(simulation.id, state.id);
  const unStatus = await buildStateUnStatus(simulation.id, state.id, turnIncomes.incomes);
  const owed = [...debts.imf, ...debts.creditsTaken, ...debts.reparationsOwed];
  const obligations = await buildStateObligationForecast({ simulation, stateId: state.id, turnIncomes, debts, unStatus });
  const incomeForecast = await buildStateIncomeForecast({ simulation, stateId: state.id, turnIncomes, debts });
  const ministerForecast = await buildMinisterInvestmentForecast({ simulationId: simulation.id, stateId: state.id, expectedIncome: incomeForecast.total, simulation, turnIncomes });
  // Rate ugovora o nabavci dospevaju na pocetku sledeceg poteza i knjize se u njega, ne u potez u toku.
  const expenseForecastAmounts = toAmounts(obligations.items, [STATE_EXPENSE.WEAPON_PROCUREMENT]);
  const incomeForecastAmounts = toAmounts(incomeForecast.items);
  const confederationMembers = state.isConfederation
    ? presentConfederationMembers(await listConfederationMemberRows(simulation.id, state.id), turnIncomes)
    : [];
  const expenses = await buildStateExpenseTurns(simulation, state.id, estimatedIncome, expenseForecastAmounts);
  const lastTurnActions = await buildLastTurnActions(simulation.id, state.id, simulation.turnNumber - 1);
  if (expenses.last) expenses.last.actions = lastTurnActions;

  return {
    simulation: { id: simulation.id, turnNumber: simulation.turnNumber, currentYear: simulation.currentYear, currentMonth: simulation.currentMonth },
    state: { id: state.id, name: state.name, budget: Number(state.budget ?? 0), isConfederation: state.isConfederation },
    expenses,
    incomes: await buildStateIncomeTurns(simulation, state.id, incomeForecastAmounts),
    years: await buildStateYearLedgers(simulation, state.id, { incomeForecast: incomeForecastAmounts, expenseForecast: expenseForecastAmounts }),
    debts: {
      ...debts,
      owedSummary: summarizeDebts(owed),
      receivableSummary: summarizeDebts([...debts.creditsGiven, ...debts.reparationsReceived])
    },
    transfers: (await listSimulationStateBudgetTransferRows(simulation.id, state.id)).map(normalizeStateBudgetTransferRow),
    un: { ...unStatus, paid: await sumStateUnPayments(simulation.id, state.id) },
    obligations,
    ministerForecast,
    suggestions: await buildEconomySuggestions(simulation.id, state, debts),
    incomeForecast,
    budgets: await presentStateBudgets(simulation.id, state.id, { obligationItems: obligations.items, expectedIncome: incomeForecast.total }),
    // Potpisi na dokumentima obaveza (REQ-SW-1428): nosioci funkcija; prazno mjesto vodi vršilac dužnosti.
    ministers: Object.fromEntries((await listStateGovernmentPosts(state.id)).map(({ post, engineer }) => [post, `${engineer.firstName} ${engineer.lastName}`])),
    armyUpkeep: await buildStateArmyUpkeepBreakdown(simulation.id, state.id),
    confederationMembers,
    confederationContributionsTotal: confederationMembers.reduce(
      (sum, member) => sum + Number(member.estimatedContribution ?? 0),
      0
    )
  };
}

export { getStateFinanceRecord };
