const WAR_STATUS = { LOSING: 'losing', WINNING: 'winning', EVEN: 'even' };
const WAR_EMIGRATION_RATES = { losing: 0.01, winning: 0.005, even: 0.005 };
const STATUS_SEVERITY = { winning: 1, even: 2, losing: 3 };

// Drzava u vise ratova dobija najlosiji status (gubi > izjednaceno > pobedjuje).
function worseWarStatus(current, next) {
  if (!current) return next;
  return STATUS_SEVERITY[next] > STATUS_SEVERITY[current] ? next : current;
}

function isWarRefuge(status) {
  return !status || status === WAR_STATUS.WINNING;
}

function summarizeStateEconomies(cities) {
  const economies = new Map();
  cities.forEach((city) => {
    const key = Number(city.stateId);
    const entry = economies.get(key) ?? { income: 0, population: 0 };
    entry.income += Math.max(0, Number(city.income) || 0);
    entry.population += Math.max(0, Number(city.population) || 0);
    economies.set(key, entry);
  });
  return economies;
}

// Ratna selidba (REQ-SW-304): iz svakog grada drzave koja gubi rat odlazi 1%, iz drzave koja pobedjuje
// (ili je izjednaceno) 0.5%. Odredista su neokupirani gradovi drzava koje pobedjuju ili nisu u ratu, osim
// sopstvene drzave; drzava dobija srazmerno jacini ekonomije (prihod gradova), a unutar drzave po broju stanovnika.
// Opcioni attraction (Urbanista) mnozi tezinu utocista, emigrationFactor (Demograf) stopu odlaska.
// cities: [{ stateId, homeStateId|null, population, income, isOccupied, warStatus, homeWarStatus }] -> grupe kanala.
function planWarMigration(cities) {
  const economies = summarizeStateEconomies(cities);
  const refuges = [];
  cities.forEach((city, index) => {
    const economy = economies.get(Number(city.stateId));
    if (city.isOccupied || !isWarRefuge(city.warStatus) || !economy || economy.population <= 0) return;
    const attraction = Math.max(0, city.attraction ?? 1);
    const weight = (economy.income * Math.max(0, Number(city.population) || 0) * attraction) / economy.population;
    if (weight > 0) refuges.push({ index, stateId: Number(city.stateId), weight });
  });
  const sourcesByState = new Map();
  cities.forEach((city, index) => {
    const rate = (WAR_EMIGRATION_RATES[city.homeWarStatus] ?? 0) * Math.max(0, city.emigrationFactor ?? 1);
    const count = Math.floor(Math.max(0, Number(city.population) || 0) * rate);
    if (count <= 0) return;
    const key = Number(city.homeStateId ?? city.stateId);
    if (!sourcesByState.has(key)) sourcesByState.set(key, []);
    sourcesByState.get(key).push({ index, count });
  });
  return [...sourcesByState.entries()]
    .map(([stateId, sources]) => ({
      sources,
      destinations: refuges.filter((refuge) => refuge.stateId !== stateId).map(({ index, weight }) => ({ index, weight }))
    }))
    .filter((group) => group.destinations.length > 0);
}

export { WAR_EMIGRATION_RATES, WAR_STATUS, planWarMigration, worseWarStatus };
