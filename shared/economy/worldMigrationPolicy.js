const WORLD_MIGRATION_MAX_RATE = 0.005;

function unemploymentPercentOf(city) {
  const population = Math.max(0, Number(city.population) || 0);
  return population > 0 ? (Math.max(0, Number(city.unemployed) || 0) / population) * 100 : 0;
}

// Svetski prosek nezaposlenosti: zbir nezaposlenih / zbir stanovnika svih gradova x 100.
function resolveWorldUnemploymentPercent(cities) {
  const population = cities.reduce((sum, city) => sum + Math.max(0, Number(city.population) || 0), 0);
  const unemployed = cities.reduce((sum, city) => sum + Math.max(0, Number(city.unemployed) || 0), 0);
  return population > 0 ? (unemployed / population) * 100 : 0;
}

// Udeo iseljenih grada sa stopom u iznad proseka A: 0.5% x (u - A) / (100 - A); 0 za u <= A.
function resolveWorldEmigrationRate(unemploymentPercent, averagePercent) {
  if (unemploymentPercent <= averagePercent || averagePercent >= 100) return 0;
  return WORLD_MIGRATION_MAX_RATE * Math.min(1, (unemploymentPercent - averagePercent) / (100 - averagePercent));
}

// Svetska selidba (REQ-SW-210): izvori su gradovi iznad proseka, odredista svi gradovi ispod proseka
// sa tezinom (A - u), bez obzira na drzavu. Opcioni emigrationFactor (Demograf) mnozi broj iseljenih,
// a attraction (Urbanista) tezinu odredista. cities: [{ population, unemployed }] -> jedna grupa kanala.
function planWorldMigration(cities) {
  const averagePercent = resolveWorldUnemploymentPercent(cities);
  const sources = [];
  const destinations = [];
  cities.forEach((city, index) => {
    const rate = unemploymentPercentOf(city);
    const share = resolveWorldEmigrationRate(rate, averagePercent) * Math.max(0, city.emigrationFactor ?? 1);
    const leaving = Math.floor(Math.max(0, Number(city.population) || 0) * share);
    if (leaving > 0) sources.push({ index, count: leaving });
    if (rate < averagePercent) destinations.push({ index, weight: (averagePercent - rate) * Math.max(0, city.attraction ?? 1) });
  });
  return { averagePercent, groups: [{ sources, destinations }] };
}

export { WORLD_MIGRATION_MAX_RATE, planWorldMigration, resolveWorldEmigrationRate, resolveWorldUnemploymentPercent };
