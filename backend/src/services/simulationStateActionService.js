import {
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  resolveFactoryInvestmentCost,
  resolveInfrastructureInvestmentCost,
  STATE_EXPENSE
} from '../../../shared/economy/index.js';
import {
  debitStateBudget,
  setStateCapitalCity,
  updateCityInfrastructure,
  updateFactoryXp
} from '../repositories/simulationCityRepository.js';
import { recordFactoryInvestment } from '../repositories/simulationFactoryInvestmentRepository.js';
import { ensureCityCanBeCapital } from '../repositories/simulationStateCapitalRepository.js';
import { setConfederationCapitalCity } from '../repositories/confederationCapitalRepository.js';
import { withTransaction } from '../repositories/simulationWarWriteHelpers.js';
import { loadEconomySimulation } from './simulationEconomyService.js';
import { buildStateRecord, listStateCities, loadStateOrThrow } from './simulationStateEconomyService.js';
import { conflictError } from './warErrors.js';
import {
  normalizeFactoryXpPoints,
  normalizeInfrastructurePoints,
  parsePositiveInteger
} from './simulationEconomyValidation.js';
import { budgetShortageMessage } from '../repositories/simulationStateBudgetPotRepository.js';
import { loadTechnologyEffects } from '../repositories/science/technologyRepository.js';
import { resolveGovernmentCostFactors } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from '../repositories/simulationGovernmentBonusRepository.js';

// Grupne akcije placa sama drzava jednim atomskim umanjenjem budzeta. Grupna ulaganja konfederacije
// obuhvataju gradove svih clanica i placaju se iz kasa konfederacije (REQ-SW-461).
async function runStateAction(simulationIdValue, stateIdValue, action, { allowConfederation = false } = {}) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  if ((state.isConfederation && !allowConfederation) || state.isUnEntity) {
    throw conflictError('Grupne akcije su dostupne samo državama koje posjeduju gradove.', 'state_not_manageable');
  }
  await withTransaction(async () => action(state, await listStateCities(simulation.id, state), simulation));
  return buildStateRecord(simulation, await loadStateOrThrow(simulation.id, state.id));
}

const INVESTMENT_OPTIONS = Object.freeze({ allowConfederation: true });

async function chargeState(stateId, amount, actionLabel, expenseCategory) {
  if (!(await debitStateBudget(stateId, amount, expenseCategory))) {
    throw conflictError(`Nema dovoljno sredstava za ${actionLabel}. ${budgetShortageMessage(expenseCategory)}`, 'insufficient_budget');
  }
}

function investStateInfrastructure(simulationId, stateId, payload) {
  const points = normalizeInfrastructurePoints(payload, MAX_INFRASTRUCTURE_POINTS_PER_ACTION);
  return runStateAction(simulationId, stateId, async (state, cities, simulation) => {
    if (cities.length === 0) throw conflictError('Država nema gradove.', 'state_has_no_cities');
    const factor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(state.id)).infrastructure;
    const effectsOf = await loadTechnologyEffects(simulation.id);
    const cost = factor * cities.reduce(
      (sum, city) => sum + resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points)
        * effectsOf(city.stateId).constructionCostFactor,
      0
    );
    await chargeState(state.id, cost, 'ulaganje u infrastrukturu svih gradova', STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT);
    for (const city of cities) await updateCityInfrastructure(city.id, city.infrastructure + points);
  }, INVESTMENT_OPTIONS);
}

// Svaka fabrika drzave dobija isti broj XP poena; cena je zbir po fabrikama (uz popust inzenjera razvoja).
async function investStateFactories(simulationId, stateId, payload) {
  const points = normalizeFactoryXpPoints(payload, MAX_FACTORY_XP_PER_ACTION);
  return runStateAction(simulationId, stateId, async (state, cities) => {
    const factories = cities.flatMap((city) => city.factories);
    if (factories.length === 0) throw conflictError('Država nema fabrike.', 'state_has_no_factories');
    const factor = resolveGovernmentCostFactors(await loadStateGovernmentBonuses(state.id)).factoryXp;
    const costs = factories.map((factory) => resolveFactoryInvestmentCost(points, factory.engineerEffects?.development ?? 0) * factor);
    const cost = costs.reduce((sum, value) => sum + value, 0);
    await chargeState(state.id, cost, 'ulaganje u sve fabrike', STATE_EXPENSE.FACTORY_INVESTMENT);
    for (const [index, factory] of factories.entries()) {
      await updateFactoryXp(factory.id, factory.xp + points);
      await recordFactoryInvestment(factory.id, costs[index], factory.xp, factory.xp + points);
    }
  }, INVESTMENT_OPTIONS);
}

// Konfederacija bira jedan od gradova clanica; glavni gradovi republika se ne mijenjaju (REQ-SW-459).
async function changeConfederationCapital(simulation, state, cityId) {
  const cities = await listStateCities(simulation.id, state);
  const city = cities.find((candidate) => candidate.id === cityId);
  if (!city) throw conflictError('Izabrani grad ne pripada nijednoj članici konfederacije.', 'city_not_in_state');
  if (city.isCapital) throw conflictError(`${city.name} je već glavni grad konfederacije.`, 'city_already_capital');
  await ensureCityCanBeCapital(simulation.id, city);
  await setConfederationCapitalCity(state.id, city.id);
  return buildStateRecord(simulation, await loadStateOrThrow(simulation.id, state.id));
}

async function changeStateCapital(simulationId, stateId, payload) {
  const cityId = parsePositiveInteger(payload?.cityId, 'ID grada');
  const simulation = await loadEconomySimulation(simulationId);
  const state = await loadStateOrThrow(simulation.id, stateId);
  if (state.isConfederation) return changeConfederationCapital(simulation, state, cityId);
  return runStateAction(simulationId, stateId, async (state, cities, simulation) => {
    const city = cities.find((candidate) => candidate.id === cityId);
    if (!city) throw conflictError('Izabrani grad ne pripada ovoj državi.', 'city_not_in_state');
    if (city.isCapital) throw conflictError(`${city.name} je već glavni grad.`, 'city_already_capital');
    await ensureCityCanBeCapital(simulation.id, city);
    await setStateCapitalCity(state.id, city.id);
  });
}

export { changeStateCapital, investStateFactories, investStateInfrastructure };
