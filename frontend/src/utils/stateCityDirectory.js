// Imenik gradova na stranici drzave: brzi filteri, sortiranje i isticanje grada iz URL-a (REQ-SW-259).
const HIGH_UNEMPLOYMENT_PERCENT = 25;

const CITY_FILTERS = Object.freeze([
  { key: '', label: 'Svi', test: () => true },
  { key: 'capital', label: 'Glavni grad', test: (city) => city.isCapital },
  { key: 'occupied', label: 'Okupirani', test: (city) => city.isOccupied },
  { key: 'declining', label: 'Fabrike u padu', test: (city) => city.decliningFactoryCount > 0 },
  { key: 'unemployment', label: `Nezaposlenost > ${HIGH_UNEMPLOYMENT_PERCENT}%`, test: (city) => city.unemploymentPercent > HIGH_UNEMPLOYMENT_PERCENT },
  { key: 'industry', label: 'Bez fabrika', test: (city) => city.factoryCount === 0 },
  { key: 'university', label: 'Sa univerzitetom', test: (city) => city.universityCount > 0 },
  { key: 'no_university', label: 'Bez univerziteta', test: (city) => city.universityCount === 0 }
]);

// Filter minimalnog ukupnog nivoa univerziteta u gradu (REQ-SW-1345, #848).
const CITY_UNI_LEVEL_FILTERS = Object.freeze([
  { key: '', label: 'Svaki nivo univ.' },
  { key: '1', label: 'Univ. nv. 1+' },
  { key: '2', label: 'Univ. nv. 2+' },
  { key: '3', label: 'Univ. nv. 3+' },
  { key: '5', label: 'Univ. nv. 5+' },
  { key: '10', label: 'Univ. nv. 10+' }
]);

const CITY_SORTS = Object.freeze({
  population: { label: 'Stanovnici', compare: (left, right) => right.population - left.population },
  income: { label: 'Prihod / potez', compare: (left, right) => right.projectedIncome - left.projectedIncome },
  unemployment: { label: 'Nezaposlenost', compare: (left, right) => right.unemploymentPercent - left.unemploymentPercent },
  factories: { label: 'Fabrike', compare: (left, right) => right.factoryLevelTotal - left.factoryLevelTotal || right.factoryCount - left.factoryCount },
  universities: { label: 'Univerziteti', compare: (left, right) => right.universityLevelTotal - left.universityLevelTotal || right.universityCount - left.universityCount },
  growth: { label: 'Rast (pret. potez)', compare: (left, right) => right.lastChange - left.lastChange },
  name: { label: 'Ime', compare: (left, right) => left.name.localeCompare(right.name, 'sr') }
});

function withIncome(city) {
  return {
    ...city,
    projectedIncome: (city.projectedTaxIncome ?? 0) + (city.projectedFactoryIncome ?? 0),
    factoryLevelTotal: city.factoryLevelTotal ?? 0,
    universityCount: Number(city.universityCount ?? 0),
    universityLevelTotal: Number(city.universityLevelTotal ?? 0)
  };
}

// ?filter=&uniLevel=&sort=&view=cards&city=<id> (podrazumevano kartice) (city = grad sa cije stranice se doslo, istaknut u listi).
function readCityDirectory(searchParams, defaultView = 'cards') {
  const filter = searchParams.get('filter') ?? '';
  const uniLevel = searchParams.get('uniLevel') ?? '';
  const sort = searchParams.get('sort') ?? 'population';
  return {
    filter: CITY_FILTERS.some((option) => option.key === filter) ? filter : '',
    uniLevel: CITY_UNI_LEVEL_FILTERS.some((option) => option.key === uniLevel) ? uniLevel : '',
    sort: CITY_SORTS[sort] ? sort : 'population',
    view: ['cards', 'table'].includes(searchParams.get('view')) ? searchParams.get('view') : defaultView,
    highlightId: searchParams.get('city') ?? ''
  };
}

function matchesQuery(city, query) {
  const needle = query.trim().toLowerCase();
  return !needle || [city.name, city.stateName].some((text) => String(text ?? '').toLowerCase().includes(needle));
}

function matchesUniLevel(city, uniLevel) {
  const minLevel = Number(uniLevel);
  if (!minLevel) return true;
  return city.universityCount > 0 && city.universityLevelTotal >= minLevel;
}

function filterStateCities(cities, { filter, uniLevel = '', sort = 'population', query = '' }) {
  const test = CITY_FILTERS.find((option) => option.key === filter)?.test ?? (() => true);
  return cities
    .map(withIncome)
    .filter((city) => test(city) && matchesUniLevel(city, uniLevel) && matchesQuery(city, query))
    .sort((left, right) => CITY_SORTS[sort].compare(left, right) || left.id - right.id);
}

function countCityFilters(cities) {
  const rows = cities.map(withIncome);
  return Object.fromEntries(CITY_FILTERS.map((option) => [option.key, rows.filter(option.test).length]));
}

export {
  CITY_FILTERS, CITY_SORTS, CITY_UNI_LEVEL_FILTERS, HIGH_UNEMPLOYMENT_PERCENT,
  countCityFilters, filterStateCities, readCityDirectory, withIncome
};
