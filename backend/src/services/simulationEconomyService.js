import { groupFactoriesByCity, presentCity, presentCityCosts } from '../models/simulationCityModel.js';
import {
  findSimulationCity,
  findStateBudget,
  listCityFactories,
  listSimulationCities,
  listSimulationFactories,
  listSimulationFactoryNames
} from '../repositories/simulationCityRepository.js';
import { syncSimulationCitiesInTransaction } from '../repositories/simulationCitySeedRepository.js';
import {
  findLastEconomyTurn,
  findSimulationEconomyHeader,
  listEconomyStates
} from '../repositories/simulationEconomyReadRepository.js';
import { pickDefaultFactoryName, resolveUnemploymentPercent } from '../../../shared/economy/index.js';
import { notFoundError } from './warErrors.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';

async function loadEconomySimulation(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  await syncSimulationCitiesInTransaction(simulationId);
  return simulation;
}

function summarizeState(state, cities) {
  const totals = cities.reduce((sum, city) => ({
    population: sum.population + city.population,
    employed: sum.employed + city.employed,
    unemployed: sum.unemployed + city.unemployed,
    factoryCount: sum.factoryCount + city.factoryCount,
    factoryLevelTotal: sum.factoryLevelTotal + city.factoryLevelTotal,
    factoryXpDecay: sum.factoryXpDecay + city.factoryXpDecay,
    jobCapacity: sum.jobCapacity + city.jobCapacity,
    projectedTaxIncome: sum.projectedTaxIncome + city.projectedTaxIncome,
    projectedFactoryIncome: sum.projectedFactoryIncome + city.projectedFactoryIncome
  }), {
    population: 0,
    employed: 0,
    unemployed: 0,
    factoryCount: 0,
    factoryLevelTotal: 0,
    factoryXpDecay: 0,
    jobCapacity: 0,
    projectedTaxIncome: 0,
    projectedFactoryIncome: 0
  });

  return {
    ...state,
    ...totals,
    cityCount: cities.length,
    capital: cities.find((city) => city.isCapital) ?? null,
    unemploymentPercent: resolveUnemploymentPercent(totals.employed, totals.unemployed)
  };
}

function withoutFactories(city) {
  const { factories, ...rest } = city;
  return { ...rest, decliningFactoryCount: factories.filter((factory) => factory.dropsNextTurn).length };
}

async function listPresentedCities(simulationId) {
  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  return (await listSimulationCities(simulationId)).map((city) => presentCity(city, factoriesByCity.get(city.id) ?? []));
}

async function getSimulationEconomyRecord(simulationIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const cities = await listPresentedCities(simulation.id);
  const states = (await listEconomyStates(simulation.id))
    .map((state) => summarizeState(state, cities.filter((city) => city.stateId === state.id)))
    .filter((state) => state.cityCount > 0);
  const world = summarizeState({}, cities);

  return {
    simulation,
    world: {
      population: world.population,
      employed: world.employed,
      unemployed: world.unemployed,
      unemploymentPercent: world.unemploymentPercent,
      cityCount: cities.length,
      factoryCount: world.factoryCount,
      factoryLevelTotal: world.factoryLevelTotal,
      projectedTaxIncome: world.projectedTaxIncome,
      projectedFactoryIncome: world.projectedFactoryIncome
    },
    lastTurn: await findLastEconomyTurn(simulation.id),
    states,
    cities: cities.map(withoutFactories)
  };
}

async function loadCityOrThrow(simulationId, cityIdValue) {
  const cityId = parsePositiveInteger(cityIdValue, 'ID grada');
  const city = await findSimulationCity(simulationId, cityId);
  if (!city) throw notFoundError('Grad nije pronadjen u ovoj simulaciji.', 'city_not_found');
  return city;
}

async function buildCityRecord(simulation, cityId) {
  const city = await loadCityOrThrow(simulation.id, cityId);
  const factories = await listCityFactories(city.id);
  const presented = presentCity(city, factories);
  return {
    simulation,
    city: presented,
    stateBudget: await findStateBudget(city.stateId),
    costs: presentCityCosts(city),
    suggestedFactoryName: pickDefaultFactoryName(city.name, factories.length, await listSimulationFactoryNames(simulation.id))
  };
}

async function getSimulationCityRecord(simulationIdValue, cityIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  return buildCityRecord(simulation, cityIdValue);
}

export {
  buildCityRecord,
  getSimulationCityRecord,
  getSimulationEconomyRecord,
  listPresentedCities,
  loadCityOrThrow,
  loadEconomySimulation,
  summarizeState,
  withoutFactories
};
