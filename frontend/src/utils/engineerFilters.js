import { matchesStateFilter } from './stateFilterUi';

const STATUS_FILTERS = Object.freeze([
  { value: '', label: 'Svi' },
  { value: 'employed', label: 'Zaposleni' },
  { value: 'unemployed', label: 'Nezaposleni' },
  { value: 'government', label: 'U vladi' },
  { value: 'diplomat', label: 'Diplomate' },
  { value: 'emigrant', label: 'U inostranstvu' },
  { value: 'retiring', label: 'Pred penzijom' }
]);

const SORT_OPTIONS = Object.freeze([
  { value: 'level', label: 'Nivo (najvisi prvi)' },
  { value: 'perk', label: 'Nivo perka (najvisi prvi)' },
  { value: 'remaining', label: 'Najmanje do penzije' },
  { value: 'name', label: 'Ime' },
  { value: 'graduated', label: 'Najnoviji diplomci' }
]);

const RETIRING_TURNS = 4;

const COMPARATORS = {
  level: (left, right) => right.level - left.level || right.progressPercent - left.progressPercent,
  perk: (left, right) => (right.perkLevel ?? 0) - (left.perkLevel ?? 0) || (right.perkXp ?? 0) - (left.perkXp ?? 0),
  remaining: (left, right) => left.remainingTurns - right.remainingTurns,
  name: (left, right) => left.fullName.localeCompare(right.fullName, 'sr'),
  graduated: (left, right) => right.graduatedTurn - left.graduatedTurn
};

function matchesStatus(engineer, status) {
  if (status === 'employed' || status === 'unemployed' || status === 'government' || status === 'diplomat') return engineer.status === status;
  if (status === 'emigrant') return engineer.isEmigrant;
  if (status === 'retiring') return engineer.remainingTurns <= RETIRING_TURNS;
  return true;
}

function matchesQuery(engineer, query) {
  return !query || [engineer.fullName, engineer.factoryName, engineer.cityName, engineer.universityName]
    .some((value) => String(value ?? '').toLocaleLowerCase('sr').includes(query));
}

// Drzava filtrira po drzavi u kojoj inzenjer radi ili cije je drzavljanstvo.
// Perk filtrira po kljucu perka ili po ministarstvu ("ministry:<kljuc>").
function matchesPerk(engineer, perk) {
  if (!perk) return true;
  if (perk.startsWith('ministry:')) return engineer.perkMinistry === perk.slice('ministry:'.length);
  return engineer.perkKey === perk;
}

function filterEngineers(engineers, { query, stateIds = null, skill, perk, status, sort }) {
  const normalizedQuery = String(query ?? '').trim().toLocaleLowerCase('sr');
  return engineers
    .filter((engineer) => matchesStateFilter(stateIds, engineer.workStateId, engineer.homeStateId))
    .filter((engineer) => !skill || engineer.skill === skill)
    .filter((engineer) => matchesPerk(engineer, perk))
    .filter((engineer) => matchesStatus(engineer, status))
    .filter((engineer) => matchesQuery(engineer, normalizedQuery))
    .sort((left, right) => (COMPARATORS[sort] ?? COMPARATORS.level)(left, right) || left.id - right.id);
}

// Filteri se cuvaju u URL-u (deljiv link); prazna vrednost uklanja parametar.
function readEngineerFilters(searchParams) {
  return {
    stateId: searchParams.get('state') ?? '',
    skill: searchParams.get('skill') ?? '',
    perk: searchParams.get('perk') ?? '',
    status: searchParams.get('status') ?? '',
    sort: searchParams.get('sort') ?? 'level',
    view: searchParams.get('view') === 'cards' ? 'cards' : 'table',
    engineerId: searchParams.get('engineer') ?? ''
  };
}

function withParam(searchParams, key, value) {
  const next = new URLSearchParams(searchParams);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

export { RETIRING_TURNS, SORT_OPTIONS, STATUS_FILTERS, filterEngineers, readEngineerFilters, withParam };
