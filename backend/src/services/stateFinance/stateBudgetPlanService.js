import {
  BUDGET_KEYS,
  resolveBudgetLabel,
  resolveBudgetPlan
} from '../../../../shared/economy/index.js';
import { all } from '../../config/database.js';
import {
  loadBudgetShares,
  loadPotBalances,
  saveBudgetShares
} from '../../repositories/simulationStateBudgetPotRepository.js';
import { findSimulationEconomyHeader } from '../../repositories/simulationEconomyReadRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { loadStateDebts } from './stateDebtsLoader.js';
import { withFirstUniversityReserve } from '../premier/firstUniversityReserveService.js';
import { buildStateIncomeForecast } from './stateIncomeForecast.js';
import { buildStateObligationForecast, buildStateUnStatus } from './stateObligationForecast.js';

// Obaveze i ocekivani prihod sledeceg obracuna (osnova za minimalne procente kasa).
async function loadStateBudgetForecast(simulation, stateId, turnIncomes) {
  const debts = await loadStateDebts(simulation.id, stateId);
  const unStatus = await buildStateUnStatus(simulation.id, stateId, turnIncomes.incomes);
  const obligations = await buildStateObligationForecast({ simulation, stateId, turnIncomes, debts, unStatus });
  const incomeForecast = await buildStateIncomeForecast({ simulation, stateId, turnIncomes, debts });
  return { obligationItems: obligations.items, expectedIncome: incomeForecast.total, incomeItems: incomeForecast.items, debts };
}

async function resolveStatePlan(stateId, forecast) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return null;
  const plan = resolveBudgetPlan({ shares: await loadBudgetShares(stateId), balances, ...forecast });
  return { balances, plan };
}

async function presentStateBudgets(simulationId, stateId, forecast) {
  const resolved = await resolveStatePlan(stateId, forecast);
  if (!resolved) return { enabled: false, categories: [], expectedIncome: forecast.expectedIncome, total: 0 };
  const { balances, plan } = resolved;
  const shares = await loadBudgetShares(stateId);
  return withFirstUniversityReserve(simulationId, stateId, {
    enabled: true,
    expectedIncome: forecast.expectedIncome,
    total: BUDGET_KEYS.reduce((sum, key) => sum + balances[key], 0),
    categories: BUDGET_KEYS.map((key) => ({
      key,
      label: resolveBudgetLabel(key),
      balance: balances[key],
      share: shares[key],
      minimumShare: plan.minimums[key],
      mandatory: plan.mandatory[key]
    }))
  });
}

// Pocetak obracuna poteza: kasa ciji procenat ne pokriva obavezne rashode automatski se koriguje.
// Radi unutar transakcije poteza, pa ne sme da ucitava simulaciju kroz tok koji otvara sopstvenu transakciju.
async function correctSimulationBudgetShares(simulationId) {
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) return;
  const turnIncomes = await loadStateTurnIncomes(simulation.id);
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;',
    [simulation.id]
  );
  for (const row of rows) {
    const stateId = Number(row.id);
    const resolved = await resolveStatePlan(stateId, await loadStateBudgetForecast(simulation, stateId, turnIncomes));
    if (resolved?.plan.changed) await saveBudgetShares(stateId, resolved.plan.shares);
  }
}

export { correctSimulationBudgetShares, loadStateBudgetForecast, presentStateBudgets, resolveStatePlan };
