import { run } from '../config/database.js';
import {
  allocateOccupationExodus,
  allocateStateMigrations,
  allocateWorldBirths,
  decayFactoryXp,
  decayInfrastructure,
  resolveCityDeaths,
  resolveCityIncome,
  resolveOccupiedCityIncome,
  resolveWorldBirthRate
} from '../../../shared/economy/index.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { resolveCityOccupation } from '../models/simulationCityOccupationModel.js';
import { listSimulationCities, listSimulationFactories, updateFactoryXp } from './simulationCityRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';

// Migracije po nezaposlenosti unutar drzave i iseljavanje iz okupiranih gradova (REQ-SW-131).
function resolveCityMigrations(cities, incomes, occupations) {
  const inputs = cities.map((city, index) => ({
    stateId: city.stateId,
    population: city.population,
    unemployed: incomes[index].unemployed,
    isOccupied: occupations[index].isOccupied,
    homeStateId: occupations[index].officialStateId
  }));
  const exodus = allocateOccupationExodus(inputs);
  return allocateStateMigrations(inputs).map((migration, index) => {
    const emigrants = migration.emigrants + exodus[index].emigrants;
    const immigrants = migration.immigrants + exodus[index].immigrants;
    return { emigrants, immigrants, net: immigrants - emigrants };
  });
}

// Okupiran grad knjizi napadacu umanjen porez i profit fabrika (REQ-SW-130).
function resolveCityTurnResults(cities, factoriesByCity, simulationId, turnNumber, map) {
  const populationBefore = cities.reduce((sum, city) => sum + city.population, 0);
  const birthRate = resolveWorldBirthRate(simulationId, turnNumber);
  const occupations = cities.map((city) => resolveCityOccupation(map, city));
  const incomes = cities.map((city, index) => resolveOccupiedCityIncome(
    resolveCityIncome(city.population, factoriesByCity.get(city.id) ?? []),
    occupations[index].isOccupied
  ));
  const births = allocateWorldBirths(
    Math.round(populationBefore * birthRate),
    cities.map((city, index) => ({ ...city, unemploymentPercent: incomes[index].unemploymentPercent }))
  );
  const migrations = resolveCityMigrations(cities, incomes, occupations);

  const results = cities.map((city, index) => {
    const factories = factoriesByCity.get(city.id) ?? [];
    const income = incomes[index];
    const deaths = resolveCityDeaths(city.population);
    return {
      city,
      factories,
      income,
      deaths,
      births: births[index],
      migration: migrations[index],
      population: Math.max(0, city.population - deaths + births[index] + migrations[index].net),
      infrastructure: decayInfrastructure(city.infrastructure)
    };
  });

  return { populationBefore, birthRate, results };
}

async function writeCityTurnResult(result) {
  const { city, income } = result;
  await run(
    `
      UPDATE simulation_cities
      SET population = ?, infrastructure = ?, last_births = ?, last_deaths = ?, last_tax_income = ?, last_factory_income = ?,
        last_migration = ?
      WHERE id = ?;
    `,
    [
      result.population, result.infrastructure, result.births, result.deaths, income.taxIncome, income.factoryIncome,
      result.migration.net, city.id
    ]
  );

  for (const [index, factory] of result.factories.entries()) {
    await updateFactoryXp(factory.id, decayFactoryXp(factory.xp), income.workersByFactory[index]);
  }
}

async function creditStateIncome(results) {
  const incomeByState = new Map();
  results.forEach(({ city, income }) => {
    const amount = income.taxIncome + income.factoryIncome;
    incomeByState.set(city.stateId, (incomeByState.get(city.stateId) ?? 0) + amount);
  });

  for (const [stateId, amount] of incomeByState) {
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, stateId]);
  }
}

async function insertEconomyTurn(simulationId, turnNumber, summary) {
  await run(
    `
      INSERT OR REPLACE INTO simulation_economy_turns (
        simulation_id, turn_number, population_before, births, deaths, birth_rate, tax_income, factory_income, migrants
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      turnNumber,
      summary.populationBefore,
      summary.births,
      summary.deaths,
      summary.birthRate,
      summary.taxIncome,
      summary.factoryIncome,
      summary.migrants
    ]
  );
}

// Porez i profit se racunaju na stanju pre promena poteza, pa slede smrtnost, rodjenja na nivou sveta,
// migracije unutar drzave (po nezaposlenosti pre poteza) i iseljavanje iz okupiranih gradova, degradacija infrastrukture i gubitak XP fabrika.
async function applyTurnEconomyMutations(simulationId, turnNumber) {
  await syncSimulationCities(simulationId);
  const cities = await listSimulationCities(simulationId);
  if (cities.length === 0) return;

  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const map = await findSimulationMap(simulationId);
  const { populationBefore, birthRate, results } = resolveCityTurnResults(cities, factoriesByCity, simulationId, turnNumber, map);

  await creditStateIncome(results);
  for (const result of results) {
    await writeCityTurnResult(result);
  }

  await insertEconomyTurn(simulationId, turnNumber, {
    populationBefore,
    birthRate,
    births: results.reduce((sum, result) => sum + result.births, 0),
    deaths: results.reduce((sum, result) => sum + result.deaths, 0),
    taxIncome: results.reduce((sum, result) => sum + result.income.taxIncome, 0),
    factoryIncome: results.reduce((sum, result) => sum + result.income.factoryIncome, 0),
    migrants: results.reduce((sum, result) => sum + result.migration.emigrants, 0)
  });
}

export { applyTurnEconomyMutations };
