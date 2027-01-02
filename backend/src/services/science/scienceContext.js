import {
  TECHNOLOGY_BRANCHES, resolveResearchPoints, resolveScienceCenterPlaces
} from '../../../../shared/science/index.js';
import { resolveCityIncome } from '../../../../shared/economy/employmentPolicy.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listSimulationCities, listSimulationFactories } from '../../repositories/simulationCityRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listSimulationScienceCenters } from '../../repositories/science/scienceCenterRepository.js';
import { loadTechnology, loadTechnologyEffects, loadTechnologyOwners } from '../../repositories/science/technologyRepository.js';
import { listCenterResearchers } from './researcherAssignments.js';

// Sve što treba potezu, ekranima i ponudama: centri sa istraživačima, tehnologija i stanovništvo po vlasniku.
const AVERAGE_RESEARCHER_LEVEL = 6;

// Map(ownerId -> stanovništvo svih država koje dijele tehnologiju).
function populationByOwner(cities, ownerOf) {
  const population = new Map();
  cities.forEach((city) => {
    const ownerId = ownerOf(city.stateId);
    population.set(ownerId, (population.get(ownerId) ?? 0) + city.population);
  });
  return population;
}

function bestLevels(technology) {
  return Object.fromEntries(TECHNOLOGY_BRANCHES.map(({ key }) => [
    key, Math.max(0, ...[...technology.values()].map((branches) => branches[key]?.level ?? 0))
  ]));
}

// Prihod na koji grana djeluje, bez same tehnologije. Računarstvo dobija osnovu kad razvojne kompanije postoje (#1181).
function branchBases(cities, factoriesByCity) {
  const industry = cities.reduce((sum, city) => {
    const factories = (factoriesByCity.get(city.id) ?? []).map((factory) => ({ ...factory, technologyFactor: 1 }));
    return sum + resolveCityIncome(city.population, factories).factoryIncome;
  }, 0);
  return { industry, computing: 0 };
}

// Očekivani poeni centra: stvarni istraživači, a za prazan centar prosječni u svim mjestima.
function expectedResearch(center) {
  if (center.researchers.length > 0) return center.research;
  return resolveScienceCenterPlaces(center.level) * resolveResearchPoints(AVERAGE_RESEARCHER_LEVEL);
}

async function loadScienceContext(simulationId, { engineers = null } = {}) {
  const ownerOf = await loadTechnologyOwners(simulationId);
  const cities = await listSimulationCities(simulationId);
  const cityById = new Map(cities.map((city) => [city.id, city]));
  const map = await findSimulationMap(simulationId);
  const listed = (await listSimulationScienceCenters(simulationId)).filter((center) => cityById.has(center.cityId));
  const byCenter = new Map();
  (await listCenterResearchers(simulationId, new Map(listed.map((center) => [center.id, center])), engineers)).forEach((researcher) => {
    if (!byCenter.has(researcher.centerId)) byCenter.set(researcher.centerId, []);
    byCenter.get(researcher.centerId).push(researcher);
  });
  const effectsOf = await loadTechnologyEffects(simulationId);
  const centers = listed.map((center) => {
    const isOccupied = isCityOccupied(map, cityById.get(center.cityId));
    const researchers = isOccupied ? [] : byCenter.get(center.id) ?? [];
    return {
      ...center,
      ownerId: ownerOf(center.stateId),
      decayFactor: effectsOf(center.stateId).decayFactor,
      isOccupied,
      places: resolveScienceCenterPlaces(center.level),
      researchers,
      research: researchers.reduce((sum, entry) => sum + resolveResearchPoints(entry.level, entry.fit), 0)
    };
  });
  const technology = await loadTechnology(simulationId);
  return {
    ownerOf, cities, map, centers, technology,
    population: populationByOwner(cities, ownerOf),
    bestLevels: bestLevels(technology),
    async loadBases(ownerId) {
      const factories = await listSimulationFactories(simulationId);
      const byCity = new Map();
      factories.forEach((factory) => byCity.set(factory.cityId, [...(byCity.get(factory.cityId) ?? []), factory]));
      return branchBases(cities.filter((city) => ownerOf(city.stateId) === ownerId && !isCityOccupied(map, city)), byCity);
    }
  };
}

export { expectedResearch, loadScienceContext };
