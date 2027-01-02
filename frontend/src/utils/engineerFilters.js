import { matchesStateFilter } from './stateFilterUi.js';
import { orientCompare, readSortDirection, withParam } from './educationDirectoryUi.js';
import { matchesSearch } from './searchText.js';
import { engineerWorkPerkKeys, workplaceKindOf } from './engineerPlaceUi.js';

const STATUS_FILTERS = Object.freeze([
  { value: '', label: 'Svi' },
  { value: 'employed', label: 'Zaposleni' },
  { value: 'unemployed', label: 'Nezaposleni' },
  { value: 'government', label: 'U vladi' },
  { value: 'diplomat', label: 'Diplomate' },
  { value: 'emigrant', label: 'U inostranstvu' },
  { value: 'retiring', label: 'Pred penzijom' }
]);

const workplaceOf = (engineer) => engineer.factoryName ?? engineer.centerName ?? engineer.governmentPostLabel ?? engineer.embassyHostStateName ?? '';
const byText = (read) => (left, right) => String(read(left) ?? '').localeCompare(String(read(right) ?? ''), 'sr');

// Svaka opcija ima podrazumijevani smjer; ?dir= ga obrće (klik na zaglavlje tabele).
const SORT_OPTIONS = Object.freeze([
  { value: 'level', label: 'Nivo (najviši prvi)', direction: 'desc', compare: (left, right) => right.level - left.level || right.progressPercent - left.progressPercent },
  { value: 'perk', label: 'Nivo vladinog perka (najviši prvi)', direction: 'desc', compare: (left, right) => (right.perkLevel ?? 0) - (left.perkLevel ?? 0) || (right.perkXp ?? 0) - (left.perkXp ?? 0) },
  { value: 'remaining', label: 'Najmanje poteza do penzije', direction: 'asc', compare: (left, right) => left.remainingTurns - right.remainingTurns },
  { value: 'name', label: 'Ime (A–Ž)', direction: 'asc', compare: byText((engineer) => engineer.fullName) },
  { value: 'graduated', label: 'Najnoviji diplomci', direction: 'desc', compare: (left, right) => right.graduatedTurn - left.graduatedTurn },
  { value: 'skill', label: 'Vještina (A–Ž)', direction: 'asc', compare: byText((engineer) => engineer.skill) },
  { value: 'state', label: 'Država (A–Ž)', direction: 'asc', compare: byText((engineer) => engineer.workStateName) },
  { value: 'workplace', label: 'Posao (A–Ž)', direction: 'asc', compare: byText(workplaceOf) },
  { value: 'profession', label: 'Struka (A–Ž)', direction: 'asc', compare: byText((engineer) => engineer.professionLabel) }
]);

const SORT_BY_KEY = new Map(SORT_OPTIONS.map((option) => [option.value, option]));
const RETIRING_TURNS = 4;

const engineerSortDirection = (sort) => SORT_BY_KEY.get(sort)?.direction ?? 'desc';

function matchesStatus(engineer, status) {
  if (status === 'employed' || status === 'unemployed' || status === 'government' || status === 'diplomat') return engineer.status === status;
  if (status === 'emigrant') return engineer.isEmigrant;
  if (status === 'retiring') return engineer.remainingTurns <= RETIRING_TURNS;
  return true;
}

function matchesQuery(engineer, query) {
  return matchesSearch(query, engineer.fullName, engineer.factoryName, engineer.cityName, engineer.universityName);
}

// Država filtrira po državi u kojoj inženjer radi ili čije je državljanstvo; ?place=work ostavlja samo rad u državi (REQ-SW-1448).
// Perk filtrira po ključu vladinog perka, po ministarstvu ("ministry:<ključ>") ili po perku sa posla ("work:<ključ>").
function matchesPerk(engineer, perk) {
  if (!perk) return true;
  if (perk.startsWith('work:')) return engineerWorkPerkKeys(engineer).includes(perk.slice('work:'.length));
  if (perk.startsWith('ministry:')) return engineer.perkMinistry === perk.slice('ministry:'.length);
  return engineer.perkKey === perk;
}

function filterEngineers(engineers, {
  query, stateIds = null, place = '', skill, perk, status, profession = '', kind = '', sort, direction
}) {
  const normalizedQuery = String(query ?? '').trim().toLocaleLowerCase('sr');
  const option = SORT_BY_KEY.get(sort) ?? SORT_BY_KEY.get('level');
  const compare = orientCompare(option.compare, direction ?? option.direction, option.direction);
  return engineers
    .filter((engineer) => matchesStateFilter(stateIds, engineer.workStateId, place === 'work' ? null : engineer.homeStateId))
    .filter((engineer) => !skill || engineer.skill === skill)
    .filter((engineer) => matchesPerk(engineer, perk))
    .filter((engineer) => matchesStatus(engineer, status))
    .filter((engineer) => !profession || engineer.profession === profession)
    .filter((engineer) => !kind || workplaceKindOf(engineer) === kind)
    .filter((engineer) => matchesQuery(engineer, normalizedQuery))
    .sort((left, right) => compare(left, right) || left.id - right.id);
}

// Filteri, pretraga i sortiranje se čuvaju u URL-u (dijeljiv link i povratak); prazna vrijednost uklanja parametar.
function readEngineerFilters(searchParams) {
  const requested = searchParams.get('sort') ?? 'level';
  const sort = SORT_BY_KEY.has(requested) ? requested : 'level';
  return {
    query: searchParams.get('q') ?? '',
    stateId: searchParams.get('state') ?? '',
    place: searchParams.get('place') === 'work' ? 'work' : '',
    skill: searchParams.get('skill') ?? '',
    perk: searchParams.get('perk') ?? '',
    status: searchParams.get('status') ?? '',
    profession: searchParams.get('profession') ?? '',
    kind: searchParams.get('kind') ?? '',
    sort,
    direction: readSortDirection(searchParams, engineerSortDirection(sort)),
    view: searchParams.get('view') === 'cards' ? 'cards' : 'table',
    engineerId: searchParams.get('engineer') ?? ''
  };
}

export { RETIRING_TURNS, SORT_OPTIONS, STATUS_FILTERS, engineerSortDirection, filterEngineers, readEngineerFilters, withParam };
