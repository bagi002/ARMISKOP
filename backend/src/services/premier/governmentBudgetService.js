import {
  PREMIER_POST, STRATEGY_PROFILES, isStrategyProfile, normalizePremierParams, resolveNextRegularTurn
} from '../../../../shared/government/index.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listBudgetCycles, loadBudgetCycleState } from '../../repositories/premier/budgetCycleRepository.js';
import { loadStateStrategy, saveBudgetOverride, saveGmStrategyProfile } from '../../repositories/premier/strategyRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';
import { conflictError, validationError } from '../warErrors.js';

// Budzet vlade za ekran drzave (REQ-SW-412, REQ-SW-417): profil, ciklusi sa predlozima i GM zakljucavanje.
async function loadContext(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (state.isUnEntity) throw conflictError('UN nema vladu.', 'government_not_allowed');
  return { simulation, state, turnNumber: await findSimulationTurnNumber(simulation.id) };
}

async function loadBudgetOption(stateId) {
  const option = await loadMandateOptionState(stateId, 'premier.budget', PREMIER_POST);
  return { enabled: option.enabled, params: normalizePremierParams('premier.budget', option.params) };
}

async function getGovernmentBudgetRecord(simulationIdValue, stateIdValue) {
  const { state, turnNumber } = await loadContext(simulationIdValue, stateIdValue);
  const strategy = await loadStateStrategy(state.id);
  const option = await loadBudgetOption(state.id);
  const cycle = await loadBudgetCycleState(state.id);
  return {
    turnNumber,
    profile: strategy.profile,
    gmProfile: strategy.gmProfile,
    profiles: STRATEGY_PROFILES.map(({ key, label, weights }) => ({ key, label, weights })),
    budgetOptionEnabled: option.enabled,
    cycleTurns: option.params.cycleTurns,
    nextRegularTurn: resolveNextRegularTurn(cycle, option.params, turnNumber),
    overrideUntil: strategy.overrideUntil,
    locked: strategy.overrideUntil !== null && turnNumber < strategy.overrideUntil,
    cycles: await listBudgetCycles(state.id, 5)
  };
}

async function saveStrategyProfileRecord(simulationIdValue, stateIdValue, payload) {
  const { simulation, state } = await loadContext(simulationIdValue, stateIdValue);
  if (!isStrategyProfile(payload?.profile)) throw validationError('Nepoznat strateski profil.', 'invalid_strategy_profile');
  await saveGmStrategyProfile(state.id, payload.profile);
  return getGovernmentBudgetRecord(simulation.id, state.id);
}

// GM/vlasnik zakljucava procente do sledeceg redovnog ciklusa premijera ili ukida zakljucavanje.
async function lockGovernmentBudget(stateId, turnNumber) {
  const option = await loadBudgetOption(stateId);
  if (!option.enabled) return null;
  const until = resolveNextRegularTurn(await loadBudgetCycleState(stateId), option.params, turnNumber);
  await saveBudgetOverride(stateId, until);
  return until;
}

async function saveBudgetOverrideRecord(simulationIdValue, stateIdValue, payload) {
  const { simulation, state, turnNumber } = await loadContext(simulationIdValue, stateIdValue);
  if (payload?.active) {
    if ((await lockGovernmentBudget(state.id, turnNumber)) === null) {
      throw conflictError('Premijer nema ukljucenu opciju budzeta.', 'premier_budget_disabled');
    }
  } else {
    await saveBudgetOverride(state.id, null);
  }
  return getGovernmentBudgetRecord(simulation.id, state.id);
}

export { getGovernmentBudgetRecord, lockGovernmentBudget, saveBudgetOverrideRecord, saveStrategyProfileRecord };
