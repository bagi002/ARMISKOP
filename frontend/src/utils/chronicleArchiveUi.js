// Arhiva hronike u ljusci igre (REQ-SW-591, UI-10): strelice gore/dolje, Home i End biraju izdanje.
const ARCHIVE_KEYS = Object.freeze(['ArrowUp', 'ArrowDown', 'Home', 'End']);
// Filter arhive -> parametar adrese (REQ-SW-1081); API i dalje dobija q, category, stateId i year.
const FILTER_PARAMS = Object.freeze({ q: 'q', category: 'category', stateId: 'state', year: 'year' });
const EMPTY_FILTERS = Object.freeze({ q: '', category: '', stateId: '', year: '' });

function moveEditionSelection(editions, selectedTurn, key) {
  const list = editions ?? [];
  if (list.length === 0 || !ARCHIVE_KEYS.includes(key)) return selectedTurn;
  const index = list.findIndex((entry) => entry.turnNumber === selectedTurn);
  if (key === 'Home') return list[0].turnNumber;
  if (key === 'End') return list.at(-1).turnNumber;
  if (index < 0) return list[0].turnNumber;
  const next = key === 'ArrowDown' ? Math.min(list.length - 1, index + 1) : Math.max(0, index - 1);
  return list[next].turnNumber;
}

function describeArchiveCount(editions) {
  if (editions === null) return 'učitavanje';
  const count = editions.length;
  return count === 1 ? '1 izdanje' : `${count} izdanja`;
}

function readArchiveFilters(params) {
  return Object.fromEntries(Object.entries(FILTER_PARAMS).map(([key, param]) => [key, params.get(param) ?? '']));
}

// Filteri i izabrano izdanje ostaju u adresi; prazan filter se briše, ostali parametri se zadržavaju.
function archiveFilterSearch(current, filters) {
  const next = new URLSearchParams(current);
  Object.entries(FILTER_PARAMS).forEach(([key, param]) => {
    const value = String(filters[key] ?? '');
    if (value === '') next.delete(param);
    else next.set(param, value);
  });
  return next;
}

function resolveEditionTurn(params, key = 'turn') {
  const value = Number(params.get(key));
  return Number.isInteger(value) && value > 0 ? value : null;
}

function editionSearch(current, turnNumber) {
  return editionSearchFor(current, turnNumber, 'turn');
}

function autoEditionSearch(current, turnNumber) {
  return editionSearchFor(current, turnNumber, 'autoTurn');
}

function editionSearchFor(current, turnNumber, key) {
  const next = new URLSearchParams(current);
  if (turnNumber === null || turnNumber === undefined) next.delete(key);
  else next.set(key, String(turnNumber));
  return next;
}

// Arhiva je od najnovijeg ka najstarijem: novije izdanje je iznad, starije ispod izabranog.
function adjacentEditions(editions, turnNumber) {
  const list = editions ?? [];
  const index = list.findIndex((entry) => entry.turnNumber === turnNumber);
  if (index < 0) return { newer: null, older: null };
  return { newer: list[index - 1]?.turnNumber ?? null, older: list[index + 1]?.turnNumber ?? null };
}

function chronicleEditionPath(simulationId, turnNumber) {
  const base = `/simulations/${simulationId}/chronicle`;
  return turnNumber ? `${base}?turn=${turnNumber}` : base;
}

export {
  ARCHIVE_KEYS,
  EMPTY_FILTERS,
  adjacentEditions,
  archiveFilterSearch,
  autoEditionSearch,
  chronicleEditionPath,
  describeArchiveCount,
  editionSearch,
  moveEditionSelection,
  readArchiveFilters,
  resolveEditionTurn
};
