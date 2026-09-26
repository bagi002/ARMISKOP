import { run } from '../config/database.js';
import {
  allocateWorldBirths,
  decayFactoryXp,
  decayInfrastructure,
  resolveCityDeaths,
  resolveCityIncome,
  resolveWorldBirthRate
} from '../../../shared/economy/index.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { listSimulationCities, listSimulationFactories, updateFactoryXp } from './simulationCityRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';

function resolveCityTurnResults(cities, factoriesByCity, simulationId, turnNumber) {
  const populationBefore = cities.reduce((sum, city) => sum + city.population, 0);
  const birthRate = resolveWorldBirthRate(simulationId, turnNumber);
  const incomes = cities.map((city) => resolveCityIncome(city.population, factoriesByCity.get(city.id) ?? []));
  const births = allocateWorldBirths(
    Math.round(populationBefore * birthRate),
    cities.map((city, index) => ({ ...city, unemploymentPercent: incomes[index].unemploymentPercent }))
  );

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
      population: Math.max(0, city.population - deaths + births[index]),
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
      SET population = ?, infrastructure = ?, last_births = ?, last_deaths = ?, last_tax_income = ?, last_factory_income = ?
      WHERE id = ?;
    `,
    [result.population, result.infrastructure, result.births, result.deaths, income.taxIncome, income.factoryIncome, city.id]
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
        simulation_id, turn_number, population_before, births, deaths, birth_rate, tax_income, factory_income
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      turnNumber,
      summary.populationBefore,
      summary.births,
      summary.deaths,
      summary.birthRate,
      summary.taxIncome,
      summary.factoryIncome
    ]
  );
}

// Porez i profit se racunaju na stanju pre promena poteza, pa slede smrtnost,
// rodjenja na nivou sveta, degradacija infrastrukture i gubitak XP fabrika.
async function applyTurnEconomyMutations(simulationId, turnNumber) {
  await syncSimulationCities(simulationId);
  const cities = await listSimulationCities(simulationId);
  if (cities.length === 0) return;

  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const { populationBefore, birthRate, results } = resolveCityTurnResults(cities, factoriesByCity, simulationId, turnNumber);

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
    factoryIncome: results.reduce((sum, result) => sum + result.income.factoryIncome, 0)
  });
}

export { applyTurnEconomyMutations };
