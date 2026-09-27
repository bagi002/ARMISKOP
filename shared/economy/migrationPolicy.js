import { allocateLargestRemainder } from './largestRemainder.js';

const MIGRATION_RATE = 0.02;
const MIGRATION_MIN_GAP_PERCENT = 5;

function unemploymentPercentOf(city) {
  const population = Math.max(0, Number(city.population) || 0);
  return population > 0 ? (Math.max(0, Number(city.unemployed) || 0) / population) * 100 : 0;
}

function allocateOneState(cities, indexes, migration) {
  const population = indexes.reduce((sum, index) => sum + cities[index].population, 0);
  const unemployed = indexes.reduce((sum, index) => sum + cities[index].unemployed, 0);
  if (indexes.length < 2 || population <= 0) return;
  const average = (unemployed / population) * 100;
  const rates = new Map(indexes.map((index) => [index, unemploymentPercentOf(cities[index])]));

  const sources = indexes.filter((index) => rates.get(index) >= average + MIGRATION_MIN_GAP_PERCENT);
  const destinations = indexes.filter((index) => rates.get(index) < average);
  if (sources.length === 0 || destinations.length === 0) return;

  let total = 0;
  sources.forEach((index) => {
    const leaving = Math.floor(cities[index].unemployed * MIGRATION_RATE);
    migration[index].emigrants = leaving;
    total += leaving;
  });
  const weights = destinations.map((index) => (average - rates.get(index)) * cities[index].population);
  allocateLargestRemainder(total, weights).forEach((arriving, position) => {
    migration[destinations[position]].immigrants = arriving;
  });
}

// Migracije unutar drzave: iz gradova cija je nezaposlenost bar 5 p.p. iznad proseka drzave seli se 2%
// nezaposlenih u gradove ispod proseka, srazmerno (prosek - nezaposlenost) x broj stanovnika.
// Okupirani gradovi (isOccupied) ne ucestvuju; za njih vazi iseljavanje okupacije (occupationMigrationPolicy).
// cities: [{ stateId, population, unemployed, isOccupied? }]; vraca [{ emigrants, immigrants, net }] istim redosledom.
function allocateStateMigrations(cities) {
  const migration = cities.map(() => ({ emigrants: 0, immigrants: 0 }));
  const byState = new Map();
  cities.forEach((city, index) => {
    if (city.isOccupied) return;
    if (!byState.has(city.stateId)) byState.set(city.stateId, []);
    byState.get(city.stateId).push(index);
  });
  byState.forEach((indexes) => allocateOneState(cities, indexes, migration));
  return migration.map((entry) => ({ ...entry, net: entry.immigrants - entry.emigrants }));
}

export { MIGRATION_MIN_GAP_PERCENT, MIGRATION_RATE, allocateStateMigrations };
