import { withReturnPath } from './cityReturnPath.js';

// Atlas imenik univerziteta i inženjera (REQ-SW-1070, REQ-SW-1071): filteri, pretraga i sortiranje žive u URL-u.
const EDUCATION_FILTER_KEYS = Object.freeze({
  universities: Object.freeze(['q', 'state', 'profile']),
  engineers: Object.freeze(['q', 'state', 'skill', 'perk', 'status'])
});

function withParam(searchParams, key, value) {
  const next = new URLSearchParams(searchParams);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

function readSortDirection(searchParams, defaultDirection) {
  const direction = searchParams.get('dir');
  return direction === 'asc' || direction === 'desc' ? direction : defaultDirection;
}

// Izbor iz padajuće liste vraća podrazumijevani smjer; podrazumijevano sortiranje se ne piše u adresu.
function withSort(searchParams, sortKey, defaultSort) {
  const next = withParam(searchParams, 'sort', sortKey === defaultSort ? '' : sortKey);
  next.delete('dir');
  return next;
}

// Klik na zaglavlje: ista kolona mijenja smjer, druga kolona kreće od svog podrazumijevanog smjera.
function toggleSort(searchParams, { sortKey, currentSort, currentDirection, defaultSort, defaultDirectionOf }) {
  const defaultDirection = defaultDirectionOf(sortKey);
  const direction = sortKey === currentSort ? (currentDirection === 'asc' ? 'desc' : 'asc') : defaultDirection;
  const next = withSort(searchParams, sortKey, defaultSort);
  if (direction !== defaultDirection) next.set('dir', direction);
  return next;
}

function orientCompare(compare, direction, defaultDirection) {
  return direction === defaultDirection ? compare : (left, right) => compare(right, left);
}

function clearEducationFilters(searchParams, kind) {
  const next = new URLSearchParams(searchParams);
  EDUCATION_FILTER_KEYS[kind].forEach((key) => next.delete(key));
  return next;
}

// Vidljivo stanje filtera: [{ key, label, value }] samo za postavljene vrijednosti.
function describeActiveFilters(entries) {
  return entries.filter((entry) => String(entry.value ?? '').trim() !== '');
}

function countNoun(count, [singular, plural]) {
  return count % 10 === 1 && count % 100 !== 11 ? singular : plural;
}

function educationCountLabel(shown, total, nouns) {
  return shown === total ? `${total} ${countNoun(total, nouns)}` : `${shown} od ${total} ${countNoun(total, nouns)}`;
}

// Dosije grada u kojem je univerzitet; bez `selection` otvara karticu i izbor tog univerziteta.
function universityCityPath(simulationId, university, returnTo, selection = { tab: 'universities', university: String(university.id) }) {
  const query = new URLSearchParams(selection).toString();
  return withReturnPath(`/simulations/${simulationId}/cities/${university.cityId}${query ? `?${query}` : ''}`, returnTo);
}

export {
  EDUCATION_FILTER_KEYS,
  clearEducationFilters,
  describeActiveFilters,
  educationCountLabel,
  orientCompare,
  readSortDirection,
  toggleSort,
  universityCityPath,
  withParam,
  withSort
};
