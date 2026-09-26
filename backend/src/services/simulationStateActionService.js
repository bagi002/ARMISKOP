import {
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  resolveFactoryInvestmentCost,
  resolveInfrastructureInvestmentCost
} from '../../../shared/economy/index.js';
import { debitStateBudget, updateCityInfrastructure, updateFactoryXp } from '../repositories/simulationCityRepository.js';
import { withTransaction } from '../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from './simulationEconomyService.js';
import { buildStateRecord, listStateCities, loadStateOrThrow } from './simulationStateEconomyService.js';
import { conflictError } from './warErrors.js';
import { normalizeFactoryXpPoints, normalizeInfrastructurePoints } from './simulationEconomyValidation.js';

// Grupne akcije placa sama drzava jednim atomskim umanjenjem budzeta.
async function runStateAction(simulationIdValue, stateIdValue, action) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if (state.isConfederation || state.isUnEntity) {
    throw conflictError('Grupne akcije su dostupne samo drzavama koje poseduju gradove.', 'state_not_manageable');
  }
  await withTransaction(async () => action(state, await listStateCities(simulation.id, state)));
  return buildStateRecord(simulation, await loadStateOrThrow(simulation.id, state.id));
}

async function chargeState(stateId, amount, actionLabel) {
  if (!(await debitStateBudget(stateId, amount))) {
    throw conflictError(`Drzava nema dovoljno budzeta za ${actionLabel}.`, 'insufficient_budget');
  }
}

function investStateInfrastructure(simulationId, stateId, payload) {
  const points = normalizeInfrastructurePoints(payload, MAX_INFRASTRUCTURE_POINTS_PER_ACTION);
  return runStateAction(simulationId, stateId, async (state, cities) => {
    if (cities.length === 0) throw conflictError('Drzava nema gradove.', 'state_has_no_cities');
    const cost = cities.reduce(
      (sum, city) => sum + resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points),
      0
    );
    await chargeState(state.id, cost, 'ulaganje u infrastrukturu svih gradova');
    for (const city of cities) await updateCityInfrastructure(city.id, city.infrastructure + points);
  });
}

// Svaka fabrika drzave dobija isti broj XP poena; cena je broj fabrika x poeni x cena poena.
async function investStateFactories(simulationId, stateId, payload) {
  const points = normalizeFactoryXpPoints(payload, MAX_FACTORY_XP_PER_ACTION);
  return runStateAction(simulationId, stateId, async (state, cities) => {
    const factories = cities.flatMap((city) => city.factories);
    if (factories.length === 0) throw conflictError('Drzava nema fabrike.', 'state_has_no_factories');
    await chargeState(state.id, resolveFactoryInvestmentCost(points) * factories.length, 'ulaganje u sve fabrike');
    for (const factory of factories) await updateFactoryXp(factory.id, factory.xp + points);
  });
}

export { investStateFactories, investStateInfrastructure };
