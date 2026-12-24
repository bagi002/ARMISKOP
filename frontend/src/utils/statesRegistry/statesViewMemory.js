// Izbor prikaza registra država (REQ-SW-1442): kolone budžeta i vojske važe svuda, a otvorene grupe po partiji.
const DETAILS_KEY = 'armiskop.states-details';
const openKey = (simulationId) => `armiskop.states-open.${simulationId}`;

function read(key) {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Prikaz radi i bez pamćenja.
  }
}

const readShowsDetails = () => read(DETAILS_KEY) === true;
const storeShowsDetails = (value) => write(DETAILS_KEY, Boolean(value));

// Bez zapisa vraća null, pa ekran sam bira početno stanje.
function readOpenGroups(simulationId) {
  const stored = read(openKey(simulationId));
  return Array.isArray(stored) ? new Set(stored.map(String)) : null;
}
const storeOpenGroups = (simulationId, ids) => write(openKey(simulationId), [...ids]);

export { readOpenGroups, readShowsDetails, storeOpenGroups, storeShowsDetails };
