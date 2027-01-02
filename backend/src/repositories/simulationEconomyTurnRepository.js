import { run } from '../config/database.js';
import {
  allocateWorldBirths,
  decayFactoryXp,
  decayInfrastructure,
  resolveCityDeaths,
  resolveWorldBirths
} from '../../../shared/economy/index.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { resolveCityEconomy } from '../models/simulationCityEconomyModel.js';
import { resolveCityPopulationTurn } from '../models/simulationCityPopulationTurnModel.js';
import { loadCityEconomyContext } from './simulationCityEconomyContextRepository.js';
import { loadWarStatusesByState } from './simulationWarMigrationRepository.js';
import { writeCityComposition } from './simulationCityNationalityRepository.js';
import { listSimulationCities, listSimulationFactories, updateFactoryXp } from './simulationCityRepository.js';
import { loadBirthShares } from './nationality/cityBirthShareRepository.js';
import { listActiveInsurgencies } from './exile/insurgencyRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { decayDevelopmentCompanies } from './developmentCompanyRepository.js';
import { resolveInfrastructureDecayFactor } from '../models/developmentCityPerkModel.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { resolveFactoryDecayReduction } from '../../../shared/government/index.js';
import { recordStateIncomeAmounts } from './simulationStateIncomeLedgerRepository.js';

// Okupiran grad knjizi napadacu umanjen porez i profit fabrika (REQ-SW-130, REQ-SW-215), a deo poreza
// ide vladama u egzilu (REQ-SW-217).
// Stanovnistvo (umrli, rodjeni, selidbe, nacionalnost) racuna resolveCityPopulationTurn (REQ-SW-209, REQ-SW-210).
function resolveCityTurnResults(cities, factoriesByCity, turnNumber, context) {
  const populationBefore = cities.reduce((sum, city) => sum + city.population, 0);
  const deaths = cities.reduce((sum, city) => sum + resolveCityDeaths(city.population), 0);
  const totalBirths = resolveWorldBirths(populationBefore, deaths);
  const birthRate = populationBefore > 0 ? totalBirths / populationBefore : 0;
  const economies = cities.map((city) => resolveCityEconomy(city, factoriesByCity.get(city.id) ?? [], context));
  const occupations = economies.map((economy) => economy.occupation);
  const incomes = economies.map((economy) => economy.income);
  const compositionsByCityId = context.compositions;
  const births = allocateWorldBirths(
    totalBirths,
    cities.map((city, index) => ({ ...city, unemploymentPercent: incomes[index].unemploymentPercent }))
  );
  const population = resolveCityPopulationTurn({
    cities, incomes, occupations, births, compositionsByCityId, nationalityByState: context.nationalityByState,
    birthSharesByCityId: context.birthShares, turnNumber, warStatuses: context.warStatuses,
    governmentBonuses: context.governmentBonuses, insurgencies: context.insurgencies, technologyEffects: context.technologyEffects,
    developmentCompanies: context.developmentCompanies
  });

  const decayFactors = cities.map((city, index) =>
    resolveInfrastructureDecayFactor(context.developmentCompanies?.get(city.id), occupations[index]));
  const results = cities.map((city, index) => ({
    city,
    factories: factoriesByCity.get(city.id) ?? [],
    income: incomes[index],
    diaspora: economies[index].diaspora,
    births: births[index],
    ...population.cities[index],
    infrastructureDecayFactor: decayFactors[index],
    infrastructure: decayInfrastructure(city.infrastructure, decayFactors[index])
  }));

  return { populationBefore, birthRate, results };
}

async function writeCityTurnResult(result, governmentBonuses) {
  const { city, income } = result;
  await run(
    `
      UPDATE simulation_cities
      SET population = ?, infrastructure = ?, last_births = ?, last_deaths = ?, last_tax_income = ?, last_factory_income = ?,
        last_development_income = ?, last_migration = ?, last_world_migration = ?
      WHERE id = ?;
    `,
    [
      result.population, result.infrastructure, result.births, result.deaths, income.taxIncome, income.factoryIncome,
      income.developmentIncome, result.migration.net, result.migration.worldNet, city.id
    ]
  );
  await writeCityComposition(city.simulationId, city.id, result.composition);

  const bonuses = governmentBonuses?.get(Number(city.stateId)) ?? {};
  for (const [index, factory] of result.factories.entries()) {
    const decayReduction = resolveFactoryDecayReduction(factory.engineerEffects?.maintenance ?? 0, bonuses, factory.energyDecayFactor);
    await updateFactoryXp(factory.id, decayFactoryXp(factory.xp, decayReduction), income.workersByFactory[index]);
  }
}

async function creditStateIncome(results) {
  const incomeByState = new Map();
  const add = (stateId, category, amount) => {
    const amounts = incomeByState.get(stateId) ?? {};
    amounts[category] = (amounts[category] ?? 0) + (Number(amount) || 0);
    incomeByState.set(stateId, amounts);
  };
  results.forEach(({ city, income, diaspora }) => {
    add(city.stateId, STATE_INCOME.CITY_TAX, income.taxIncome);
    add(city.stateId, STATE_INCOME.FACTORY_PROFIT, income.factoryIncome);
    add(city.stateId, STATE_INCOME.DEVELOPMENT_COMPANY_INCOME, income.developmentIncome);
    diaspora.forEach((share) => add(share.stateId, STATE_INCOME.DIASPORA_TAX, share.amount));
  });

  for (const [stateId, amounts] of incomeByState) {
    const amount = Object.values(amounts).reduce((sum, value) => sum + value, 0);
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, stateId]);
    await recordStateIncomeAmounts(stateId, amounts);
  }
}

async function insertEconomyTurn(simulationId, turnNumber, summary) {
  await run(
    `
      INSERT OR REPLACE INTO simulation_economy_turns (
        simulation_id, turn_number, population_before, births, deaths, birth_rate, tax_income, factory_income, migrants,
        world_migrants, development_income
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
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
      summary.migrants,
      summary.worldMigrants,
      summary.developmentIncome
    ]
  );
}

function sumResults(results, pick) {
  return results.reduce((sum, result) => sum + pick(result), 0);
}

// Ulaganja posle priliva (ministri, REQ-SW-312) menjaju XP fabrika i infrastrukturu, pa se pad racuna na sveze stanje.
async function refreshInvestedState(simulationId, results) {
  const factoryXp = new Map((await listSimulationFactories(simulationId)).map((factory) => [factory.id, factory.xp]));
  const infrastructure = new Map((await listSimulationCities(simulationId)).map((city) => [city.id, city.infrastructure]));
  return results.map((result) => ({
    ...result,
    infrastructure: decayInfrastructure(
      infrastructure.get(result.city.id) ?? result.city.infrastructure, result.infrastructureDecayFactor
    ),
    factories: result.factories.map((factory) => ({ ...factory, xp: factoryXp.get(factory.id) ?? factory.xp }))
  }));
}

// Porez i profit se racunaju na stanju pre promena poteza, pa slede smrtnost, rodjenja na nivou sveta,
// selidbe (unutar drzave, iz okupacije, svetska po nezaposlenosti pre poteza, ratna), degradacija infrastrukture i gubitak XP fabrika.
// afterIncome se poziva cim su porez i profit fabrika u kasama, a pre pada XP-a i infrastrukture.
async function applyTurnEconomyMutations(simulationId, turnNumber, { afterIncome = null } = {}) {
  await syncSimulationCities(simulationId);
  const cities = await listSimulationCities(simulationId);
  if (cities.length === 0) return;

  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const context = { ...(await loadCityEconomyContext(simulationId)), warStatuses: await loadWarStatusesByState(simulationId) };
  context.birthShares = await loadBirthShares(simulationId);
  context.insurgencies = await listActiveInsurgencies(simulationId);
  const resolved = resolveCityTurnResults(cities, factoriesByCity, turnNumber, context);
  const { populationBefore, birthRate } = resolved;

  await creditStateIncome(resolved.results);
  if (afterIncome) await afterIncome();
  const results = afterIncome ? await refreshInvestedState(simulationId, resolved.results) : resolved.results;
  for (const result of results) {
    await writeCityTurnResult(result, context.governmentBonuses);
  }
  await decayDevelopmentCompanies(simulationId, context.technologyEffects);

  await insertEconomyTurn(simulationId, turnNumber, {
    populationBefore,
    birthRate,
    births: sumResults(results, (result) => result.births),
    deaths: sumResults(results, (result) => result.deaths),
    taxIncome: sumResults(results, (result) => result.income.taxIncome + result.income.diasporaTax),
    factoryIncome: sumResults(results, (result) => result.income.factoryIncome),
    developmentIncome: sumResults(results, (result) => result.income.developmentIncome),
    migrants: sumResults(results, (result) => result.migration.emigrants),
    worldMigrants: sumResults(results, (result) => result.migration.worldEmigrants)
  });
}

export { applyTurnEconomyMutations };
