import {
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  isNameTaken,
  pickDefaultFactoryName,
  resolveFactoryBuildCost,
  resolveFactoryInvestmentCost,
  resolveInfrastructureInvestmentCost,
  STATE_EXPENSE
} from '../../../shared/economy/index.js';
import {
  debitStateBudget,
  findCityFactory,
  findSimulationTurnNumber,
  insertFactory,
  listCityFactories,
  listSimulationCityNames,
  listSimulationFactoryNames,
  setStateCapitalCity,
  updateCityInfrastructure,
  updateCityName,
  updateFactoryName,
  updateFactoryXp
} from '../repositories/simulationCityRepository.js';
import { recordFactoryInvestment } from '../repositories/simulationFactoryInvestmentRepository.js';
import { ensureCityCanBeCapital } from '../repositories/simulationStateCapitalRepository.js';
import { withTransaction } from '../repositories/simulationWarWriteHelpers.js';
import { buildCityRecord, loadCityOrThrow, loadEconomySimulation } from './simulationEconomyService.js';
import { conflictError, notFoundError } from './warErrors.js';
import {
  normalizeCityName,
  normalizeFactoryName,
  normalizeFactoryRename,
  normalizeFactoryXpPoints,
  normalizeInfrastructurePoints,
  parsePositiveInteger
} from './simulationEconomyValidation.js';
import { budgetShortageMessage } from '../repositories/simulationStateBudgetPotRepository.js';
import { resolveGovernmentCostFactors } from '../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from '../repositories/simulationGovernmentBonusRepository.js';
import { loadTechnologyEffects } from '../repositories/science/technologyRepository.js';
import { resolveInvestmentPayer } from './confederationInvestmentPayer.js';

async function chargeState(stateId, amount, actionLabel, expenseCategory) {
  if (!(await debitStateBudget(stateId, amount, expenseCategory))) {
    throw conflictError(`Nema dovoljno sredstava za ${actionLabel}. ${budgetShortageMessage(expenseCategory)}`, 'insufficient_budget');
  }
}

// Zajednicki tok akcije nad gradom: ucitaj, izvrsi atomski, vrati osvezen grad.
async function runCityAction(simulationIdValue, cityIdValue, action) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const city = await loadCityOrThrow(simulation.id, cityIdValue);
  await withTransaction(() => action(simulation, city));
  return buildCityRecord(simulation, city.id);
}

async function loadFactoryOrThrow(city, factoryIdValue) {
  const factory = await findCityFactory(city.id, parsePositiveInteger(factoryIdValue, 'ID fabrike'));
  if (!factory) throw notFoundError('Fabrika nije pronađena u ovom gradu.', 'factory_not_found');
  return factory;
}

function renameSimulationCity(simulationId, cityId, payload) {
  const name = normalizeCityName(payload);
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    if (isNameTaken(name, await listSimulationCityNames(simulation.id, city.id))) {
      throw conflictError(`Grad sa imenom "${name}" već postoji u simulaciji.`, 'city_name_taken');
    }
    await updateCityName(city.id, name);
  });
}

function setSimulationCityAsCapital(simulationId, cityId) {
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    if (city.isCapital) {
      throw conflictError(`${city.name} je već glavni grad države ${city.stateName}.`, 'city_already_capital');
    }
    await ensureCityCanBeCapital(simulation.id, city);
    await setStateCapitalCity(city.stateId, city.id);
  });
}

// Popusti vlade (REQ-SW-312) vaze za drzavu koja placa: vlasnika grada ili njegovu konfederaciju (REQ-SW-461).
async function loadPayerFactors(payerId) {
  return resolveGovernmentCostFactors(await loadStateGovernmentBonuses(payerId));
}

function investCityInfrastructure(simulationId, cityId, payload) {
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const points = normalizeInfrastructurePoints(payload, MAX_INFRASTRUCTURE_POINTS_PER_ACTION);
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    const factors = await loadPayerFactors(payerId);
    const { constructionCostFactor } = (await loadTechnologyEffects(simulation.id))(city.stateId);
    const cost = resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points) * factors.infrastructure
      * constructionCostFactor;
    await chargeState(payerId, cost, 'ulaganje u infrastrukturu', STATE_EXPENSE.INFRASTRUCTURE_INVESTMENT);
    await updateCityInfrastructure(city.id, city.infrastructure + points);
  });
}

function buildCityFactory(simulationId, cityId, payload) {
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const factories = await listCityFactories(city.id);
    const usedNames = await listSimulationFactoryNames(simulation.id);
    const name = normalizeFactoryName(payload, pickDefaultFactoryName(city.name, factories.length, usedNames));
    if (isNameTaken(name, usedNames)) {
      throw conflictError(`Fabrika sa imenom "${name}" već postoji u simulaciji.`, 'factory_name_taken');
    }
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    const { constructionCostFactor } = (await loadTechnologyEffects(simulation.id))(city.stateId);
    await chargeState(payerId, resolveFactoryBuildCost(factories.length) * constructionCostFactor, 'izgradnju fabrike',
      STATE_EXPENSE.FACTORY_INVESTMENT);
    await insertFactory(simulation.id, city.id, { name, turnNumber: await findSimulationTurnNumber(simulation.id) });
  });
}

// Ulaganje kupuje XP poene; nivo (i broj radnih mesta) raste kada XP predje prag sledeceg nivoa.
async function investCityFactory(simulationId, cityId, factoryId, payload) {
  const points = normalizeFactoryXpPoints(payload, MAX_FACTORY_XP_PER_ACTION);
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const factory = await loadFactoryOrThrow(city, factoryId);
    const discount = factory.engineerEffects?.development ?? 0;
    const payerId = await resolveInvestmentPayer(simulation.id, city, payload);
    const factors = await loadPayerFactors(payerId);
    const cost = resolveFactoryInvestmentCost(points, discount) * factors.factoryXp;
    await chargeState(payerId, cost, 'ulaganje u fabriku', STATE_EXPENSE.FACTORY_INVESTMENT);
    await updateFactoryXp(factory.id, factory.xp + points);
    await recordFactoryInvestment(factory.id, cost, factory.xp, factory.xp + points);
  });
}

async function renameCityFactory(simulationId, cityId, factoryId, payload) {
  const name = normalizeFactoryRename(payload);
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const factory = await loadFactoryOrThrow(city, factoryId);
    if (isNameTaken(name, await listSimulationFactoryNames(simulation.id, factory.id))) {
      throw conflictError(`Fabrika sa imenom "${name}" već postoji u simulaciji.`, 'factory_name_taken');
    }
    await updateFactoryName(factory.id, name);
  });
}

export {
  buildCityFactory,
  investCityFactory,
  investCityInfrastructure,
  renameCityFactory,
  renameSimulationCity,
  setSimulationCityAsCapital
};
