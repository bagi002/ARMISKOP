import { buildCashReport, buildSpentRows } from '../../../../shared/turnReport/cashReport.js';
import { all } from '../../config/database.js';
import { listDemandRuleAnswers } from '../../repositories/confederation/demandRuleRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadStateStatisticsExtras } from '../../repositories/simulationStatisticsExtrasRepository.js';
import { findSimulationTurn, loadCurrentSnapshots } from '../../repositories/simulationStatisticsRepository.js';
import { listExpiredItems, listOpenItems } from '../../repositories/turnReport/turnReportOpenItemsRepository.js';
import {
  completeTurnReportRow, deleteOlderTurnReports, listPlayedStates, listTurnReportRows, readLedgerSince, saveTurnBaseline
} from '../../repositories/turnReport/turnReportRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { listTechnologyChanges } from '../../../../shared/science/index.js';
import { loadTechnologyLevels } from '../science/technologyChanges.js';
import { loadStateDebts } from '../stateFinance/stateDebtsLoader.js';
import { buildLastTurnActions } from '../stateFinance/stateLastTurnActions.js';
import { buildStateIncomeForecast, toAmounts } from '../stateFinance/stateIncomeForecast.js';
import { buildStateObligationForecast, buildStateUnStatus } from '../stateFinance/stateObligationForecast.js';

const ACTION_LIMIT = 6;

// Izvještaj je dopuna: njegova greška ne smije zaustaviti potez.
async function guarded(label, task) {
  try {
    await task();
  } catch (error) {
    console.error(`${label}:`, error);
  }
}

async function readBudget(stateId) {
  const [row] = await all('SELECT starting_budget, absorbed_into_state_id FROM simulation_states WHERE id = ?;', [stateId]);
  return row && row.absorbed_into_state_id === null ? Number(row.starting_budget) || 0 : null;
}

async function loadStateMetrics(simulationId) {
  const { states } = await loadCurrentSnapshots(simulationId);
  const extras = await loadStateStatisticsExtras(simulationId);
  return new Map(states.map((state) => [Number(state.stateId), {
    territory: Math.round(Number(state.territory) || 0), population: Math.round(Number(state.population) || 0),
    armyPoints: Math.round(Number(state.armyPoints) || 0), soldiers: Math.round(Number(extras.get(state.stateId)?.soldiers) || 0)
  }]));
}

// Ista računica kao „poslije obračuna“ u Finansijama: kasa, prilivi i obaveze sljedećeg obračuna.
async function loadAnnouncement(simulation, stateId, budget, turnIncomes) {
  const debts = await loadStateDebts(simulation.id, stateId);
  const unStatus = await buildStateUnStatus(simulation.id, stateId, turnIncomes.incomes);
  const obligations = await buildStateObligationForecast({ simulation, stateId, turnIncomes, debts, unStatus });
  const income = await buildStateIncomeForecast({ simulation, stateId, turnIncomes, debts });
  return { income: toAmounts(income.items), expense: toAmounts(obligations.items), after: budget + income.total - obligations.total };
}

// Stanje svake države igrača neposredno pred obračun; ponovljen potez prepisuje raniji snimak.
async function captureTurnBaseline(simulationId) {
  await guarded('Stanje prije poteza nije zapisano', async () => {
    const states = await listPlayedStates(simulationId);
    if (!states.length) return;
    const simulation = await loadEconomySimulation(simulationId);
    const turnIncomes = await loadStateTurnIncomes(simulationId);
    const metrics = await loadStateMetrics(simulationId);
    for (const state of states) {
      const budget = await readBudget(state.id);
      const ledger = await readLedgerSince(state.id, simulation.turnNumber);
      await saveTurnBaseline(simulationId, simulation.turnNumber + 1, state, {
        name: state.name, budget, ledger, metrics: metrics.get(state.id) ?? null, openItems: await listOpenItems(state.id),
        technology: await loadTechnologyLevels(simulationId, state.id),
        announced: await loadAnnouncement(simulation, state.id, budget, turnIncomes),
        actions: (await buildLastTurnActions(simulationId, state.id, simulation.turnNumber)).slice(0, ACTION_LIMIT)
          .map(({ label, amount }) => ({ label, amount: Math.round(amount) }))
      });
    }
  });
}

async function completeState(simulationId, { stateId, content }, turnNumber, metrics) {
  const { name, budget, ledger, announced, actions, openItems } = content;
  const after = await readBudget(stateId);
  const base = {
    technology: listTechnologyChanges(content.technology, await loadTechnologyLevels(simulationId, stateId)),
    name, spent: buildSpentRows(ledger.expense), actions, expired: await listExpiredItems(openItems), ruleAnswers: await listDemandRuleAnswers(stateId, turnNumber),
    metrics: { before: content.metrics, after: metrics.get(stateId) ?? null }
  };
  // Pripojena ili ugašena država nema svoju kasu, pa ni račun koji bi se zatvorio.
  if (after === null) return { ...base, isGone: true, cash: null };
  return {
    ...base, isGone: false,
    cash: buildCashReport({
      budgetBefore: budget, budgetAfter: after, ledgerBefore: ledger, ledgerAfter: await readLedgerSince(stateId, turnNumber - 1), announced
    })
  };
}

// Zove se kad su i odluke AI država završene, jer i one mijenjaju kasu.
async function completeTurnReports(simulationId) {
  await guarded('Izvještaj poteza nije sastavljen', async () => {
    const { turnNumber } = await findSimulationTurn(simulationId);
    const rows = (await listTurnReportRows(simulationId, turnNumber)).filter((row) => !row.isComplete);
    if (!rows.length) return;
    const metrics = await loadStateMetrics(simulationId);
    for (const row of rows) await completeTurnReportRow(simulationId, turnNumber, row.stateId, await completeState(simulationId, row, turnNumber, metrics));
    await deleteOlderTurnReports(simulationId, turnNumber);
  });
}

export { captureTurnBaseline, completeTurnReports };
