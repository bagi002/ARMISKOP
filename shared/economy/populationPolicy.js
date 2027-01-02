import { allocateLargestRemainder } from './largestRemainder.js';

const DEATH_RATE_PER_TURN = 0.006;
const WORLD_POPULATION_GROWTH_RATE = 0.001;
const BIRTH_WEIGHT_MIN_POPULATION = 100;
const UNEMPLOYMENT_ATTRACTION_PENALTY = 0.75;

// mortalityFactor: medicina (REQ-SW-1697). Broj rođenih se računa iz smrti bez medicine (resolveWorldBirths),
// pa spašeni životi ne smanjuju rođene drugim državama.
function resolveCityDeaths(population, mortalityFactor = 1) {
  return Math.min(Math.max(0, population), Math.round(Math.max(0, population) * DEATH_RATE_PER_TURN * mortalityFactor));
}

function resolveWorldBirths(population, deaths) {
  if (population <= 0) return 0;
  return deaths + Math.max(1, Math.round(population * WORLD_POPULATION_GROWTH_RATE));
}

// 0% nezaposlenih -> x1, 100% nezaposlenih -> x0.25; linearno izmedju.
function resolveEmploymentAttraction(unemploymentPercent) {
  const share = Math.min(100, Math.max(0, Number(unemploymentPercent) || 0)) / 100;
  return 1 - UNEMPLOYMENT_ATTRACTION_PENALTY * share;
}

// city: { infrastructure, population, unemploymentPercent? }; bez podatka o nezaposlenosti racuna se 100%.
function resolveBirthWeight(city) {
  const infrastructure = Math.max(0, Number(city.infrastructure) || 0) / 100;
  const unemploymentPercent = city.unemploymentPercent ?? 100;
  return infrastructure * infrastructure
    * resolveEmploymentAttraction(unemploymentPercent)
    * Math.sqrt(Math.max(BIRTH_WEIGHT_MIN_POPULATION, Number(city.population) || 0));
}

// Rodjeni sveta se dele na sve gradove srazmerno infrastrukturi i zaposlenosti, bez obzira na drzavu.
function allocateWorldBirths(totalBirths, cities) {
  const weights = cities.map(resolveBirthWeight);
  return allocateLargestRemainder(totalBirths, weights.some((weight) => weight > 0) ? weights : cities.map((city) => city.population));
}

export {
  WORLD_POPULATION_GROWTH_RATE,
  DEATH_RATE_PER_TURN,
  UNEMPLOYMENT_ATTRACTION_PENALTY,
  allocateWorldBirths,
  resolveBirthWeight,
  resolveEmploymentAttraction,
  resolveCityDeaths,
  resolveWorldBirths
};
