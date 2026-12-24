import {
  BUDGET_KEYS,
  isStateBudgetKey,
  resolveBudgetLabel,
  validateBudgetShares
} from '../../../../shared/economy/index.js';
import {
  saveBudgetShares,
  syncStatePots,
  transferBetweenPots
} from '../../repositories/simulationStateBudgetPotRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { lockGovernmentBudget } from '../premier/governmentBudgetService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, validationError } from '../warErrors.js';
import { loadStateBudgetForecast, presentStateBudgets, resolveStatePlan } from './stateBudgetPlanService.js';

async function loadBudgetContext(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  await syncStatePots(state.id);
  const forecast = await loadStateBudgetForecast(simulation, state.id, await loadStateTurnIncomes(simulation.id));
  return { simulation, state, forecast };
}

// Drzava bira procente priliva po kasama (REQ-SW-307); procenat ispod minimuma odmah se dize na minimum.
async function updateStateBudgetShares(simulationIdValue, stateIdValue, payload) {
  const { simulation, state, forecast } = await loadBudgetContext(simulationIdValue, stateIdValue);
  const validated = validateBudgetShares(payload?.shares);
  if (validated.error) throw validationError(validated.error, 'invalid_budget_shares');
  await saveBudgetShares(state.id, validated.shares);
  const resolved = await resolveStatePlan(state.id, forecast);
  if (!resolved) throw conflictError('Ova država nema podijeljen budžet.', 'budget_not_split');
  if (resolved.plan.changed) await saveBudgetShares(state.id, resolved.plan.shares);
  // Rucna izmjena pregazi premijera do njegovog sledeceg redovnog ciklusa (REQ-SW-412).
  await lockGovernmentBudget(state.id, await findSimulationTurnNumber(simulation.id));
  return { budgets: await presentStateBudgets(simulation.id, state.id, forecast), corrected: resolved.plan.changed };
}

function normalizeTransfer(payload) {
  const from = String(payload?.from ?? '');
  const to = String(payload?.to ?? '');
  const amount = Math.round(Number(payload?.amount) * 100) / 100;
  if (!isStateBudgetKey(from) || !isStateBudgetKey(to)) {
    throw validationError(`Budžet mora biti jedan od: ${BUDGET_KEYS.map(resolveBudgetLabel).join(', ')}.`, 'invalid_budget');
  }
  if (from === to) throw validationError('Izvorni i ciljni budžet moraju biti različiti.', 'invalid_budget');
  if (!Number.isFinite(amount) || amount <= 0) throw validationError('Iznos prenosa mora biti pozitivan.', 'invalid_amount');
  return { from, to, amount };
}

// Rucni prenos sredstava izmedju kasa iste drzave; ukupan budzet se ne menja.
async function transferStateBudgetPot(simulationIdValue, stateIdValue, payload) {
  const transfer = normalizeTransfer(payload);
  const { simulation, state, forecast } = await loadBudgetContext(simulationIdValue, stateIdValue);
  try {
    await transferBetweenPots(state.id, transfer.from, transfer.to, transfer.amount);
  } catch (error) {
    throw conflictError(error.message, 'insufficient_budget');
  }
  return { budgets: await presentStateBudgets(simulation.id, state.id, forecast) };
}

export { transferStateBudgetPot, updateStateBudgetShares };
