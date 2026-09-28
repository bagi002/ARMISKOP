import {
  MAX_FACTORY_XP_PER_ACTION,
  MAX_INFRASTRUCTURE_POINTS_PER_ACTION,
  isNameTaken,
  pickDefaultFactoryName,
  resolveFactoryBuildCost,
  resolveFactoryInvestmentCost,
  resolveInfrastructureInvestmentCost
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

async function chargeState(stateId, amount, actionLabel) {
  if (!(await debitStateBudget(stateId, amount))) {
    throw conflictError(`Drzava nema dovoljno budzeta za ${actionLabel}.`, 'insufficient_budget');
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
  if (!factory) throw notFoundError('Fabrika nije pronadjena u ovom gradu.', 'factory_not_found');
  return factory;
}

function renameSimulationCity(simulationId, cityId, payload) {
  const name = normalizeCityName(payload);
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    if (isNameTaken(name, await listSimulationCityNames(simulation.id, city.id))) {
      throw conflictError(`Grad sa imenom "${name}" vec postoji u simulaciji.`, 'city_name_taken');
    }
    await updateCityName(city.id, name);
  });
}

function setSimulationCityAsCapital(simulationId, cityId) {
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    if (city.isCapital) {
      throw conflictError(`${city.name} je vec glavni grad drzave ${city.stateName}.`, 'city_already_capital');
    }
    await ensureCityCanBeCapital(simulation.id, city);
    await setStateCapitalCity(city.stateId, city.id);
  });
}

function investCityInfrastructure(simulationId, cityId, payload) {
  return runCityAction(simulationId, cityId, async (_simulation, city) => {
    const points = normalizeInfrastructurePoints(payload, MAX_INFRASTRUCTURE_POINTS_PER_ACTION);
    await chargeState(city.stateId, resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points), 'ulaganje u infrastrukturu');
    await updateCityInfrastructure(city.id, city.infrastructure + points);
  });
}

function buildCityFactory(simulationId, cityId, payload) {
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const factories = await listCityFactories(city.id);
    const usedNames = await listSimulationFactoryNames(simulation.id);
    const name = normalizeFactoryName(payload, pickDefaultFactoryName(city.name, factories.length, usedNames));
    if (isNameTaken(name, usedNames)) {
      throw conflictError(`Fabrika sa imenom "${name}" vec postoji u simulaciji.`, 'factory_name_taken');
    }
    await chargeState(city.stateId, resolveFactoryBuildCost(factories.length), 'izgradnju fabrike');
    await insertFactory(simulation.id, city.id, { name, turnNumber: await findSimulationTurnNumber(simulation.id) });
  });
}

// Ulaganje kupuje XP poene; nivo (i broj radnih mesta) raste kada XP predje prag sledeceg nivoa.
async function investCityFactory(simulationId, cityId, factoryId, payload) {
  const points = normalizeFactoryXpPoints(payload, MAX_FACTORY_XP_PER_ACTION);
  return runCityAction(simulationId, cityId, async (_simulation, city) => {
    const factory = await loadFactoryOrThrow(city, factoryId);
    await chargeState(city.stateId, resolveFactoryInvestmentCost(points), 'ulaganje u fabriku');
    await updateFactoryXp(factory.id, factory.xp + points);
  });
}

async function renameCityFactory(simulationId, cityId, factoryId, payload) {
  const name = normalizeFactoryRename(payload);
  return runCityAction(simulationId, cityId, async (simulation, city) => {
    const factory = await loadFactoryOrThrow(city, factoryId);
    if (isNameTaken(name, await listSimulationFactoryNames(simulation.id, factory.id))) {
      throw conflictError(`Fabrika sa imenom "${name}" vec postoji u simulaciji.`, 'factory_name_taken');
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
