import { sumMandatoryByBudget } from '../../../../shared/economy/index.js';
import { planExileBudgetTransfers } from '../../../../shared/government/index.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { listActiveInsurgencies } from '../../repositories/exile/insurgencyRepository.js';
import { loadPotBalances, syncStatePots, transferBetweenPots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateBudgetForecast } from '../stateFinance/stateBudgetPlanService.js';
import { listDrivenExiles } from './drivenExiles.js';

// AI vlada u egzilu prije podjele vojnog budzeta prebacuje novac iz kasa koje ne moze koristiti (REQ-SW-761),
// a AI ustanicka vlada dok traje rat iz ustanka sav visak preko obaveza prebacuje u Vojsku (REQ-SW-883).
async function applyExileBudgetTurn(simulationId) {
  const { exileStateIds } = await loadExileJurisdictions(simulationId);
  const insurgentIds = new Set((await listActiveInsurgencies(simulationId)).map((entry) => entry.stateId).filter((id) => !exileStateIds.has(id)));
  const driven = await listDrivenExiles(simulationId, new Set([...exileStateIds, ...insurgentIds]));
  if (!driven.length) return { moved: [] };
  const simulation = await loadEconomySimulation(simulationId);
  const incomes = await loadStateTurnIncomes(simulation.id);
  const moved = [];
  for (const stateId of driven) {
    try {
      await syncStatePots(stateId);
      const balances = await loadPotBalances(stateId);
      if (!balances) continue;
      const forecast = await loadStateBudgetForecast(simulation, stateId, incomes);
      const transfers = planExileBudgetTransfers({
        balances, mandatoryNext: sumMandatoryByBudget(forecast.obligationItems), insurgent: insurgentIds.has(stateId)
      });
      if (!transfers.length) continue;
      await withTransaction(async () => {
        for (const entry of transfers) await transferBetweenPots(stateId, entry.from, entry.to, entry.amount);
      });
      moved.push({ stateId, transfers });
    } catch (error) {
      console.error(`Budžet vlade u egzilu ili ustaničke vlade ${stateId} nije usmjeren:`, error.message);
    }
  }
  return { moved };
}

export { applyExileBudgetTurn };
