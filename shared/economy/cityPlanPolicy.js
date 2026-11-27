import { allocateLargestRemainder } from './largestRemainder.js';
import { pickDefaultCityName } from './cityNamePolicy.js';
import { nameKey } from '../naming/uniqueNames.js';

const POPULATION_PER_KM2 = 3;
const MAX_CITIES_PER_STATE = 12;
// Scenario sa spiskom imena (REQ-SW-710): svaki imenovani grad nastaje, do ove granice po drzavi.
const MAX_NAMED_CITIES_PER_STATE = 40;
const KM2_PER_CITY_STEP = 4000;
const CAPITAL_POPULATION_WEIGHT = 1.3;
const CAPITAL_INFRASTRUCTURE = 60;
const CITY_INFRASTRUCTURE_START = 48;
const CITY_INFRASTRUCTURE_STEP = 3;
const CITY_INFRASTRUCTURE_MIN = 30;

function resolveCityCount(km2, cellCount = Infinity, namedCount = 0) {
  const area = Math.max(0, Number(km2) || 0);
  if (area <= 0 || cellCount <= 0) return 0;
  const byArea = Math.min(MAX_CITIES_PER_STATE, 1 + Math.floor(Math.sqrt(area / KM2_PER_CITY_STEP)));
  const named = Math.min(MAX_NAMED_CITIES_PER_STATE, Math.max(0, Math.floor(Number(namedCount) || 0)));
  return Math.max(1, Math.min(cellCount, Math.max(byArea, named)));
}

function resolveStatePopulation(km2) {
  return Math.max(0, Math.round((Number(km2) || 0) * POPULATION_PER_KM2));
}

function resolveCityPopulationWeights(count) {
  return Array.from({ length: count }, (_, index) => (
    index === 0 ? CAPITAL_POPULATION_WEIGHT : 1 / (index + 1) ** 0.9
  ));
}

// weights[i] > 0 je istorijska velicina grada i (REQ-SW-710); grad bez nje dobija medijanu zadatih,
// a bez ijedne zadate vazi podrazumevani pad tezine po redu (prestonica 1.3, pa 1 / (i + 1)^0.9).
function resolvePlanWeights(count, weights = []) {
  const given = Array.from({ length: count }, (_, index) => Number(weights[index])).map((value) => (value > 0 ? value : null));
  const known = given.filter((value) => value !== null).sort((left, right) => left - right);
  if (!known.length) return resolveCityPopulationWeights(count);
  const fallback = known[Math.floor(known.length / 2)];
  return given.map((value) => value ?? fallback);
}

function resolveInitialInfrastructure(index) {
  if (index === 0) return CAPITAL_INFRASTRUCTURE;
  return Math.max(CITY_INFRASTRUCTURE_MIN, CITY_INFRASTRUCTURE_START - CITY_INFRASTRUCTURE_STEP * (index - 1));
}

function defaultCityName(stateName, index, usedKeys) {
  return pickDefaultCityName(stateName, index, usedKeys);
}

// Plan gradova jedne drzave; names[i] prazno znaci podrazumevano ime. usedKeys (nameKey imena,
// deli se izmedju drzava iste simulacije) dopunjuje se svim imenima plana.
function buildCityPlan({ km2, cellCount = Infinity, stateName = '', names = [], usedKeys = new Set(), weights = [] }) {
  // Imena su poravnata sa indeksom grada: broji se do zadnjeg unesenog imena.
  const named = names.reduce((last, name, index) => (String(name ?? '').trim() ? index + 1 : last), 0);
  const count = resolveCityCount(km2, cellCount, named);
  const populations = allocateLargestRemainder(resolveStatePopulation(km2), resolvePlanWeights(count, weights));
  const providedNames = populations.map((_, index) => String(names[index] ?? '').trim());
  providedNames.forEach((name) => name && usedKeys.add(nameKey(name)));

  return populations.map((population, index) => {
    const name = providedNames[index] || defaultCityName(stateName, index, usedKeys);
    usedKeys.add(nameKey(name));
    return {
      index,
      name,
      isCapital: index === 0,
      population,
      infrastructure: resolveInitialInfrastructure(index)
    };
  });
}

export {
  MAX_CITIES_PER_STATE,
  MAX_NAMED_CITIES_PER_STATE,
  POPULATION_PER_KM2,
  buildCityPlan,
  defaultCityName,
  resolveCityCount,
  resolveInitialInfrastructure,
  resolvePlanWeights,
  resolveStatePopulation
};
