// Imenik gradova na stranici drzave: brzi filteri, sortiranje i isticanje grada iz URL-a (REQ-SW-259).
const HIGH_UNEMPLOYMENT_PERCENT = 25;

const CITY_FILTERS = Object.freeze([
  { key: '', label: 'Svi', test: () => true },
  { key: 'capital', label: 'Glavni grad', test: (city) => city.isCapital },
  { key: 'occupied', label: 'Okupirani', test: (city) => city.isOccupied },
  { key: 'declining', label: 'Fabrike u padu', test: (city) => city.decliningFactoryCount > 0 },
  { key: 'unemployment', label: `Nezaposlenost > ${HIGH_UNEMPLOYMENT_PERCENT}%`, test: (city) => city.unemploymentPercent > HIGH_UNEMPLOYMENT_PERCENT },
  { key: 'industry', label: 'Bez fabrika', test: (city) => city.factoryCount === 0 }
]);

const CITY_SORTS = Object.freeze({
  population: { label: 'Stanovnici', compare: (left, right) => right.population - left.population },
  income: { label: 'Prihod / potez', compare: (left, right) => right.projectedIncome - left.projectedIncome },
  unemployment: { label: 'Nezaposlenost', compare: (left, right) => right.unemploymentPercent - left.unemploymentPercent },
  factories: { label: 'Fabrike', compare: (left, right) => right.factoryLevelTotal - left.factoryLevelTotal || right.factoryCount - left.factoryCount },
  growth: { label: 'Rast (pret. potez)', compare: (left, right) => right.lastChange - left.lastChange },
  name: { label: 'Ime', compare: (left, right) => left.name.localeCompare(right.name, 'sr') }
});

function withIncome(city) {
  return { ...city, projectedIncome: (city.projectedTaxIncome ?? 0) + (city.projectedFactoryIncome ?? 0), factoryLevelTotal: city.factoryLevelTotal ?? 0 };
}

// ?filter=&sort=&view=cards&city=<id> (podrazumevano kartice) (city = grad sa cije stranice se doslo, istaknut u listi).
function readCityDirectory(searchParams, defaultView = 'cards') {
  const filter = searchParams.get('filter') ?? '';
  const sort = searchParams.get('sort') ?? 'population';
  return {
    filter: CITY_FILTERS.some((option) => option.key === filter) ? filter : '',
    sort: CITY_SORTS[sort] ? sort : 'population',
    view: ['cards', 'table'].includes(searchParams.get('view')) ? searchParams.get('view') : defaultView,
    highlightId: searchParams.get('city') ?? ''
  };
}

function matchesQuery(city, query) {
  const needle = query.trim().toLowerCase();
  return !needle || [city.name, city.stateName].some((text) => String(text ?? '').toLowerCase().includes(needle));
}

function filterStateCities(cities, { filter, sort, query = '' }) {
  const test = CITY_FILTERS.find((option) => option.key === filter)?.test ?? (() => true);
  return cities
    .map(withIncome)
    .filter((city) => test(city) && matchesQuery(city, query))
    .sort((left, right) => CITY_SORTS[sort].compare(left, right) || left.id - right.id);
}

function countCityFilters(cities) {
  const rows = cities.map(withIncome);
  return Object.fromEntries(CITY_FILTERS.map((option) => [option.key, rows.filter(option.test).length]));
}

export { CITY_FILTERS, CITY_SORTS, HIGH_UNEMPLOYMENT_PERCENT, countCityFilters, filterStateCities, readCityDirectory, withIncome };
