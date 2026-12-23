import { resolveGdpPerCapita, resolveUnemploymentPercent } from '../../../../shared/economy/index.js';
import { loadStateKnowledge } from '../education/knowledgeIndexService.js';
import { loadCurrentSnapshots } from '../../repositories/simulationStatisticsRepository.js';
import { loadChronicleIndustry } from '../../repositories/simulationChronicleIndustryRepository.js';
import { loadChronicleFormations } from '../../repositories/simulationChronicleMilitaryRepository.js';
import { loadChronicleFinance } from '../../repositories/simulationChronicleFinanceRepository.js';
import { loadChronicleEducation } from '../../repositories/simulationChronicleEducationStateRepository.js';
import { listCityNationalities, loadChroniclePolitics } from '../../repositories/simulationChroniclePoliticsStateRepository.js';
import {
  countActiveWars,
  findUnTreasury,
  listChronicleStateRows,
  listTurnIncomes
} from '../../repositories/simulationChronicleWorldRepository.js';
import { listNationalities, loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listPresentedCities } from '../simulationEconomyService.js';
import { attachCityNationalities } from './chronicleSnapshotExtras.js';
import { attachConfederationMilitary, compactArsenal } from './chronicleMilitaryPowers.js';
import { buildMapSnapshot } from './chronicleVisualsService.js';

function roundGdp(value) {
  return value === null ? null : Math.round(value * 100) / 100;
}

function roundPercent(value) {
  return Math.round(value * 10) / 10;
}

function summarizeCities(cities) {
  const byState = new Map();
  let maxFactory = null;
  const factories = {};
  let largestCity = null;
  cities.forEach((city) => {
    const entry = byState.get(city.stateId) ?? { employed: 0, unemployed: 0, capitalCityId: null };
    entry.employed += city.employed;
    entry.unemployed += city.unemployed;
    if (city.isCapital && !city.isOccupied) entry.capitalCityId = city.id;
    byState.set(city.stateId, entry);
    if (!largestCity || city.population > largestCity.population) largestCity = city;
    city.factories.forEach((factory) => {
      factories[factory.id] = { name: factory.name, level: Number(factory.level || 0), cityId: city.id, stateId: city.stateId };
      if (!maxFactory || factory.level > maxFactory.level) {
        maxFactory = { id: factory.id, name: factory.name, level: factory.level, cityId: city.id, cityName: city.name, stateId: city.stateId };
      }
    });
  });
  return { byState, factories, maxFactory, largestCity };
}

function countArmies(armies) {
  const counts = new Map();
  armies.forEach((army) => counts.set(army.stateId, (counts.get(army.stateId) ?? 0) + 1));
  return counts;
}

// Snimak sveta na kraju poteza; sledece izdanje hronike ga poredi sa svojim (REQ-SW-239, REQ-SW-277, REQ-SW-278, REQ-SW-283).
async function buildChronicleSnapshot(simulationId, turnNumber) {
  const cities = await listPresentedCities(simulationId);
  const { states: stateSnapshots, armies } = await loadCurrentSnapshots(simulationId);
  const armyCounts = countArmies(armies);
  const { byState: knowledge } = await loadStateKnowledge(simulationId);
  const stateRows = await listChronicleStateRows(simulationId);
  const map = await findSimulationMap(simulationId);
  const incomes = await listTurnIncomes(simulationId, turnNumber - 1);
  const { byState, factories, maxFactory, largestCity } = summarizeCities(cities);
  const rowsById = new Map(stateRows.map((row) => [Number(row.id), row]));

  const states = {};
  stateSnapshots.forEach((snapshot) => {
    const row = rowsById.get(snapshot.stateId);
    if (!row || Number(row.is_un_entity) === 1 || snapshot.isConfederation) return;
    const labor = byState.get(snapshot.stateId) ?? { employed: 0, unemployed: 0, capitalCityId: null };
    states[snapshot.stateId] = {
      name: row.name,
      budget: snapshot.budget,
      territory: snapshot.territory,
      population: snapshot.population,
      armyPoints: snapshot.armyPoints,
      income: incomes.get(snapshot.stateId) ?? null,
      gdpPerCapita: roundGdp(resolveGdpPerCapita(incomes.get(snapshot.stateId) ?? null, snapshot.population)),
      knowledge: Math.round((knowledge.get(snapshot.stateId)?.index ?? 0) * 100) / 100,
      unemployment: labor.employed + labor.unemployed > 0 ? roundPercent(resolveUnemploymentPercent(labor.employed, labor.unemployed)) : null,
      capitalCityId: labor.capitalCityId,
      armyCount: armyCounts.get(snapshot.stateId) ?? 0,
      arsenal: compactArsenal(snapshot.categories)
    };
  });
  const worldArmyPoints = attachConfederationMilitary(states, stateSnapshots, rowsById, armyCounts);

  const cityMap = {};
  let employed = 0;
  let unemployed = 0;
  let population = 0;
  cities.forEach((city) => {
    employed += city.employed;
    unemployed += city.unemployed;
    population += city.population;
    cityMap[city.id] = {
      name: city.name,
      stateId: city.stateId,
      occupiedFromStateId: city.occupiedFromStateId ?? null,
      isCapital: city.isCapital,
      population: city.population
    };
  });
  attachCityNationalities(cityMap, await listCityNationalities(simulationId), await loadStateNationalityMap(simulationId));

  return {
    states,
    map: buildMapSnapshot(map),
    controlledStateIds: map ? [...new Set(map.holders.map(Number))].filter((id) => id > 0) : null,
    stateNames: Object.fromEntries(stateRows.map((row) => [row.id, row.name])),
    unifiedStateIds: stateRows.filter((row) => row.absorbed_into_state_id).map((row) => Number(row.id)),
    nationalityNames: Object.fromEntries((await listNationalities(simulationId)).map((entry) => [entry.id, entry.name])),
    cities: cityMap,
    factories,
    industry: await loadChronicleIndustry(simulationId),
    finance: await loadChronicleFinance(simulationId),
    politics: await loadChroniclePolitics(simulationId),
    education: await loadChronicleEducation(simulationId),
    military: { formations: await loadChronicleFormations(simulationId) },
    world: {
      population,
      unemploymentPercent: employed + unemployed > 0 ? roundPercent(resolveUnemploymentPercent(employed, unemployed)) : 0,
      activeWars: await countActiveWars(simulationId),
      armyPoints: worldArmyPoints,
      unTreasury: await findUnTreasury(simulationId),
      maxFactory,
      largestCityId: largestCity?.id ?? null
    }
  };
}

export { buildChronicleSnapshot };
