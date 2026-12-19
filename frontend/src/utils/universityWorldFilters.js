import { matchesStateFilter } from './stateFilterUi.js';
import { orientCompare, readSortDirection } from './educationDirectoryUi.js';

const UNIVERSITY_SORT_COLUMNS = Object.freeze({
  name: { label: 'Univerzitet', direction: 'asc', compare: (left, right) => left.name.localeCompare(right.name, 'sr') },
  city: { label: 'Grad', direction: 'asc', compare: (left, right) => left.cityName.localeCompare(right.cityName, 'sr') },
  state: { label: 'Država', direction: 'asc', compare: (left, right) => left.stateName.localeCompare(right.stateName, 'sr') },
  level: { label: 'Nivo', direction: 'desc', compare: (left, right) => right.level - left.level || right.progressPercent - left.progressPercent },
  graduates: { label: 'Diplomci po potezu', direction: 'desc', compare: (left, right) => right.expectedGraduates - left.expectedGraduates },
  active: { label: 'Aktivni diplomci', direction: 'desc', compare: (left, right) => right.activeGraduates - left.activeGraduates },
  upkeep: { label: 'Održavanje po potezu', direction: 'desc', compare: (left, right) => right.upkeep - left.upkeep }
});

const UNIVERSITY_PROFILE_KEYS = Object.freeze(['general', 'rationalization', 'productivity', 'development', 'maintenance']);

const universitySortDirection = (sort) => UNIVERSITY_SORT_COLUMNS[sort]?.direction ?? 'desc';

// Filteri, pretraga, sortiranje i prikaz stranice "Univerziteti" čuvaju se u URL-u
// (?q=&state=&profile=&sort=&dir=&view=cards; podrazumijevano tabela po nivou).
function readUniversityFilters(searchParams) {
  const requested = searchParams.get('sort') ?? 'level';
  const sort = UNIVERSITY_SORT_COLUMNS[requested] ? requested : 'level';
  return {
    query: searchParams.get('q') ?? '',
    stateId: searchParams.get('state') ?? '',
    profile: searchParams.get('profile') ?? '',
    sort,
    direction: readSortDirection(searchParams, universitySortDirection(sort)),
    view: searchParams.get('view') === 'cards' ? 'cards' : 'table'
  };
}

function matchesQuery(university, query) {
  const needle = String(query ?? '').trim().toLocaleLowerCase('sr');
  if (!needle) return true;
  return [university.name, university.cityName, university.stateName].some((text) => String(text ?? '').toLocaleLowerCase('sr').includes(needle));
}

function filterUniversities(universities, { stateIds = null, profile, sort = 'level', direction, query = '' }) {
  const column = UNIVERSITY_SORT_COLUMNS[sort] ?? UNIVERSITY_SORT_COLUMNS.level;
  const compare = orientCompare(column.compare, direction ?? column.direction, column.direction);
  return universities
    .filter((university) => matchesStateFilter(stateIds, university.stateId))
    .filter((university) => !profile || university.profile === profile)
    .filter((university) => matchesQuery(university, query))
    .sort((left, right) => compare(left, right) || left.id - right.id);
}

// Broj univerziteta po profilu računa se poslije filtera države i pretrage, prije filtera profila.
function countByProfile(universities, { stateIds = null, query = '' }) {
  const visible = universities
    .filter((university) => matchesStateFilter(stateIds, university.stateId))
    .filter((university) => matchesQuery(university, query));
  const counts = Object.fromEntries(UNIVERSITY_PROFILE_KEYS.map((key) => [key, 0]));
  visible.forEach((university) => { counts[university.profile] = (counts[university.profile] ?? 0) + 1; });
  return { counts, total: visible.length };
}

export { UNIVERSITY_PROFILE_KEYS, UNIVERSITY_SORT_COLUMNS, countByProfile, filterUniversities, readUniversityFilters, universitySortDirection };
