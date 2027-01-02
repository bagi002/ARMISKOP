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
import { loadCityEconomyContext } from '../repositories/simulationCityEconomyContextRepository.js';
import { resolveCityOccupation } from '../models/simulationCityOccupationModel.js';
import { presentNationalities } from '../models/simulationNationalityModel.js';
import { buildCityBirthScheme } from './nationality/birthSchemeService.js';
import { listCityNationalities } from '../repositories/simulationCityNationalityRepository.js';
import {
  findLastEconomyTurn,
  findSimulationEconomyHeader,
  listEconomyStates,
  listStateNamesById
} from '../repositories/simulationEconomyReadRepository.js';
import { pickDefaultFactoryName, resolveUnemploymentPercent } from '../../../shared/economy/index.js';
import { notFoundError } from './warErrors.js';
import { buildCityEducation } from './education/universityReadService.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';
import { loadPotBalances } from '../repositories/simulationStateBudgetPotRepository.js';
import { buildCityScience } from './science/scienceReadService.js';
import { loadConfederationPayer } from './confederationInvestmentPayer.js';
import { buildDevelopmentCompanyOptions } from './developmentCompany/developmentCompanyOptions.js';
import { withConfederationFilterStates } from '../repositories/simulationConfederationFilterRepository.js';
import { runExclusive } from '../middleware/writeMutex.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';

async function loadEconomySimulation(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const simulation = await findSimulationEconomyHeader(simulationId);
  if (!simulation) throw notFoundError('Simulacija nije pronađena.', 'simulation_not_found');
  // Sync pise u bazu: mora ici kroz writeMutex da ne upadnemo u tudju transakciju poteza.
  await runExclusive(() => syncSimulationCitiesInTransaction(simulationId));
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
    projectedFactoryIncome: sum.projectedFactoryIncome + city.projectedFactoryIncome,
    projectedDevelopmentIncome: sum.projectedDevelopmentIncome + city.projectedDevelopmentIncome,
    occupiedCityCount: sum.occupiedCityCount + (city.isOccupied ? 1 : 0),
    occupationPenalty: sum.occupationPenalty + (city.occupationPenalty ?? 0)
  }), {
    population: 0,
    employed: 0,
    unemployed: 0,
    factoryCount: 0,
    factoryLevelTotal: 0,
    factoryXpDecay: 0,
    jobCapacity: 0,
    projectedTaxIncome: 0,
    projectedFactoryIncome: 0,
    projectedDevelopmentIncome: 0,
    occupiedCityCount: 0,
    occupationPenalty: 0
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
  const { factories, developmentCompanies, ...rest } = city;
  return { ...rest, decliningFactoryCount: factories.filter((factory) => factory.dropsNextTurn).length };
}

function withOccupiedFromName(city, stateNames) {
  return city.isOccupied ? { ...city, occupiedFromStateName: stateNames.get(city.occupiedFromStateId) ?? null } : city;
}

function listPresentedCities(simulationId) {
  return cachedTurnLoad(`presentedCities:${simulationId}`, () => readPresentedCities(simulationId));
}

async function readPresentedCities(simulationId) {
  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const context = await loadCityEconomyContext(simulationId);
  const stateNames = await listStateNamesById(simulationId);
  return (await listSimulationCities(simulationId)).map((city) => withOccupiedFromName(
    presentCity(city, factoriesByCity.get(city.id) ?? [], context),
    stateNames
  ));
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
      projectedFactoryIncome: world.projectedFactoryIncome,
      projectedDevelopmentIncome: world.projectedDevelopmentIncome
    },
    lastTurn: await findLastEconomyTurn(simulation.id),
    states: await withConfederationFilterStates(simulation.id, states),
    cities: cities.map(withoutFactories)
  };
}

async function loadCityOrThrow(simulationId, cityIdValue) {
  const cityId = parsePositiveInteger(cityIdValue, 'ID grada');
  const city = await findSimulationCity(simulationId, cityId);
  if (!city) throw notFoundError('Grad nije pronađen u ovoj simulaciji.', 'city_not_found');
  return city;
}

async function buildCityRecord(simulation, cityId) {
  const city = await loadCityOrThrow(simulation.id, cityId);
  const factories = await listCityFactories(city.id);
  const context = await loadCityEconomyContext(simulation.id);
  const occupation = resolveCityOccupation(context.map, city);
  const presented = withOccupiedFromName(presentCity(city, factories, context), await listStateNamesById(simulation.id));
  const confederationPayer = await loadConfederationPayer(simulation.id, city.stateId);
  const homeStateId = occupation.officialStateId ?? city.stateId;
  return {
    simulation,
    city: presented,
    nationalities: presentNationalities(
      await listCityNationalities(city.id),
      [context.nationalityByState.get(Number(homeStateId))].filter(Boolean)
    ),
    birthScheme: await buildCityBirthScheme(simulation.id, city, context.nationalityByState, confederationPayer),
    stateBudget: await findStateBudget(city.stateId),
    stateBudgetPots: await loadPotBalances(city.stateId),
    confederationPayer,
    costs: presentCityCosts(presented, factories.length),
    developmentCompanyOptions: await buildDevelopmentCompanyOptions(simulation.id, city, presented),
    suggestedFactoryName: pickDefaultFactoryName(city.name, factories.length, await listSimulationFactoryNames(simulation.id)),
    ...(await buildCityEducation(city, presented.isOccupied)),
    science: await buildCityScience(simulation.id, city)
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
