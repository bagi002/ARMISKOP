import { all } from '../config/database.js';
import { resolveGdpPerCapita } from '../../../shared/economy/index.js';
import { countUnrecognizedCells, resolveCityEconomy } from '../models/simulationCityEconomyModel.js';
import { groupFactoriesByCity } from '../models/simulationCityModel.js';
import { resolveStateTurnIncomes } from '../services/territoryIncomePolicy.js';
import { loadCityEconomyContext } from './simulationCityEconomyContextRepository.js';
import { listSimulationCities, listSimulationFactories } from './simulationCityRepository.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';

// Prihod od teritorije samo za priznatu teritoriju koju drzava drzi (REQ-SW-216); vlada u egzilu nema ga.
function resolveIncomeTerritories(row, unrecognizedCells, map, exileStateIds) {
  if (exileStateIds.has(Number(row.id))) return 0;
  const unrecognizedKm2 = (unrecognizedCells.get(Number(row.id)) ?? 0) * (map?.cellKm2 ?? 0);
  return Math.max(0, Number(row.territories ?? 0) - unrecognizedKm2);
}

function loadIncomeInputs(simulationId) {
  return cachedTurnLoad(`incomeInputs:${simulationId}`, () => readIncomeInputs(simulationId));
}

async function readIncomeInputs(simulationId) {
  const stateRows = await all(
    `SELECT id, is_confederation, territories FROM simulation_states
     WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const membershipRows = await all(
    `SELECT confederation_state_id, member_state_id, contribution_percent
     FROM simulation_confederation_members WHERE simulation_id = ?;`,
    [simulationId]
  );
  const cities = await listSimulationCities(simulationId);
  const factoriesByCity = groupFactoriesByCity(await listSimulationFactories(simulationId));
  const context = await loadCityEconomyContext(simulationId);
  const unrecognizedCells = countUnrecognizedCells(context.map);
  const economies = cities.map((city) => resolveCityEconomy(city, factoriesByCity.get(city.id) ?? [], context));

  return {
    cities,
    input: {
      states: stateRows.map((row) => ({
        id: Number(row.id),
        isConfederation: Number(row.is_confederation) === 1,
        territories: resolveIncomeTerritories(row, unrecognizedCells, context.map, context.exileStateIds)
      })),
      cityIncomes: cities.map((city, index) => ({ stateId: city.stateId, ...economies[index].income })),
      diasporaIncomes: economies.flatMap((economy) => economy.diaspora),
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
