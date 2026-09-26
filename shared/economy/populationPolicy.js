import { createRandom } from '../map/prng.js';
import { allocateLargestRemainder } from './largestRemainder.js';

const DEATH_RATE_PER_TURN = 0.006;
const BIRTH_RATE_MIN = 0.003;
const BIRTH_RATE_MAX = 0.009;
const BIRTH_WEIGHT_MIN_POPULATION = 100;
const UNEMPLOYMENT_ATTRACTION_PENALTY = 0.75;

function resolveCityDeaths(population) {
  return Math.min(Math.max(0, population), Math.round(Math.max(0, population) * DEATH_RATE_PER_TURN));
}

function resolveWorldBirthRate(simulationId, turnNumber) {
  const random = createRandom(`economy-${simulationId}-turn-${turnNumber}`);
  return BIRTH_RATE_MIN + random() * (BIRTH_RATE_MAX - BIRTH_RATE_MIN);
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
  return allocateLargestRemainder(totalBirths, cities.map(resolveBirthWeight));
}

export {
  BIRTH_RATE_MAX,
  BIRTH_RATE_MIN,
  DEATH_RATE_PER_TURN,
  UNEMPLOYMENT_ATTRACTION_PENALTY,
  allocateWorldBirths,
  resolveBirthWeight,
  resolveEmploymentAttraction,
  resolveCityDeaths,
  resolveWorldBirthRate
};
