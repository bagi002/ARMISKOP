import { all } from '../config/database.js';
import { resolveCityIncome, resolveGdpPerCapita, resolveOccupiedCityIncome } from '../../../shared/economy/index.js';
import { isCityOccupied } from '../models/simulationCityOccupationModel.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { resolveStateTurnIncomes } from '../services/territoryIncomePolicy.js';
import { listSimulationCities, listSimulationFactories } from './simulationCityRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';

async function loadIncomeInputs(simulationId) {
  const stateRows = await all(
    `SELECT id, is_confederation, territories FROM simulation_states
     WHERE simulation_id = ? AND is_un_entity = 0;`,
    [simulationId]
  );
  const membershipRows = await all(
    `SELECT confederation_state_id, member_state_id, contribution_percent
     FROM simulation_confederation_members WHERE simulation_id = ?;`,
    [simulationId]
  );
  const cities = await listSimulationCities(simulationId);
  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const map = await findSimulationMap(simulationId);

  return {
    cities,
    input: {
      states: stateRows.map((row) => ({
        id: Number(row.id),
        isConfederation: Number(row.is_confederation) === 1,
        territories: Number(row.territories ?? 0)
      })),
      cityIncomes: cities.map((city) => ({
        stateId: city.stateId,
        ...resolveOccupiedCityIncome(resolveCityIncome(city.population, factoriesByCity.get(city.id) ?? []), isCityOccupied(map, city))
      })),
      memberships: membershipRows.map((row) => ({
        confederationStateId: Number(row.confederation_state_id),
        memberStateId: Number(row.member_state_id),
        contributionPercent: Number(row.contribution_percent ?? 0)
      }))
    }
  };
}

// Bruto prihod poteza svake drzave na trenutnom stanju gradova i fabrika; isti obracun
// koriste doprinos konfederaciji, UN taksa, UN nadzor (procena) i statistika prihoda.
async function loadStateTurnIncomes(simulationId) {
  return resolveStateTurnIncomes((await loadIncomeInputs(simulationId)).input);
}

// Map(stateId -> { population, turnIncome, gdpPerCapita }); konfederacija ima stanovnike svojih clanica.
async function loadStateEconomySnapshots(simulationId) {
  const { cities, input } = await loadIncomeInputs(simulationId);
  const { incomes } = resolveStateTurnIncomes(input);
  const populationByState = new Map();
  cities.forEach((city) => populationByState.set(city.stateId, (populationByState.get(city.stateId) ?? 0) + city.population));
  input.memberships.forEach(({ confederationStateId, memberStateId }) => {
    const memberPopulation = populationByState.get(memberStateId) ?? 0;
    populationByState.set(confederationStateId, (populationByState.get(confederationStateId) ?? 0) + memberPopulation);
  });

  return new Map([...incomes.values()].map((entry) => {
    const population = populationByState.get(entry.stateId) ?? 0;
    return [entry.stateId, {
      population,
      turnIncome: entry.grossIncome,
      gdpPerCapita: resolveGdpPerCapita(entry.grossIncome, population)
    }];
  }));
}

export { loadStateEconomySnapshots, loadStateTurnIncomes };
