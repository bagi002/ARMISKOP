import { matchesStateFilter } from './stateFilterUi';

const UNIVERSITY_SORT_COLUMNS = Object.freeze({
  name: { label: 'Univerzitet', compare: (left, right) => left.name.localeCompare(right.name, 'sr') },
  city: { label: 'Grad', compare: (left, right) => left.cityName.localeCompare(right.cityName, 'sr') },
  state: { label: 'Drzava', compare: (left, right) => left.stateName.localeCompare(right.stateName, 'sr') },
  level: { label: 'Nivo', compare: (left, right) => right.level - left.level || right.progressPercent - left.progressPercent },
  graduates: { label: 'Diplomci / potez', compare: (left, right) => right.expectedGraduates - left.expectedGraduates },
  active: { label: 'Aktivni diplomci', compare: (left, right) => right.activeGraduates - left.activeGraduates },
  upkeep: { label: 'Odrzavanje', compare: (left, right) => right.upkeep - left.upkeep }
});

const UNIVERSITY_PROFILE_KEYS = Object.freeze(['general', 'rationalization', 'productivity', 'development', 'maintenance']);

// Filteri, sortiranje i prikaz stranice "Univerziteti" cuvaju se u URL-u (?state=&profile=&sort=&view=cards; podrazumevano tabela).
function readUniversityFilters(searchParams) {
  const sort = searchParams.get('sort') ?? 'level';
  return {
    stateId: searchParams.get('state') ?? '',
    profile: searchParams.get('profile') ?? '',
    sort: UNIVERSITY_SORT_COLUMNS[sort] ? sort : 'level',
    view: searchParams.get('view') === 'cards' ? 'cards' : 'table'
  };
}

function matchesQuery(university, query) {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  return [university.name, university.cityName, university.stateName].some((text) => String(text ?? '').toLowerCase().includes(needle));
}

function filterUniversities(universities, { stateIds = null, profile, sort, query = '' }) {
  return universities
    .filter((university) => matchesStateFilter(stateIds, university.stateId))
    .filter((university) => !profile || university.profile === profile)
    .filter((university) => matchesQuery(university, query))
    .sort((left, right) => UNIVERSITY_SORT_COLUMNS[sort].compare(left, right) || left.id - right.id);
}

// Broj univerziteta po profilu racuna se posle filtera drzave i pretrage, pre filtera profila.
function countByProfile(universities, { stateIds = null, query = '' }) {
  const visible = universities
    .filter((university) => matchesStateFilter(stateIds, university.stateId))
    .filter((university) => matchesQuery(university, query));
  const counts = Object.fromEntries(UNIVERSITY_PROFILE_KEYS.map((key) => [key, 0]));
  visible.forEach((university) => { counts[university.profile] = (counts[university.profile] ?? 0) + 1; });
  return { counts, total: visible.length };
}

export { UNIVERSITY_PROFILE_KEYS, UNIVERSITY_SORT_COLUMNS, countByProfile, filterUniversities, readUniversityFilters };
