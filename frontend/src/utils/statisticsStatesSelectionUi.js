// Sacuvan izbor drzava na Statistika → Drzave (REQ-SW-714): localStorage po partiji.
const STORAGE_PREFIX = 'armiskop.statistics.statesSelection.';

function storageKey(simulationId) {
  return `${STORAGE_PREFIX}${Number(simulationId) || 0}`;
}

function readSavedStateIds(simulationId) {
  try {
    const raw = globalThis.localStorage?.getItem(storageKey(simulationId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const ids = parsed.map(Number).filter((id) => Number.isInteger(id) && id > 0);
    return ids.length > 0 ? ids : null;
  } catch {
    return null;
  }
}

function writeSavedStateIds(simulationId, ids) {
  try {
    const clean = [...new Set((ids ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    if (clean.length === 0) {
      globalThis.localStorage?.removeItem(storageKey(simulationId));
      return;
    }
    globalThis.localStorage?.setItem(storageKey(simulationId), JSON.stringify(clean));
  } catch {
    // Izbor vazi do osvjezavanja ako skladiste nije dostupno.
  }
}

function clearSavedStateIds(simulationId) {
  try {
    globalThis.localStorage?.removeItem(storageKey(simulationId));
  } catch {
    // Ignorisi — fallback je Top N.
  }
}

// Sacuvani ID-jevi koji jos postoje u listi; null ako nema korisnog snimka.
function resolveSavedSelection(states, simulationId) {
  const saved = readSavedStateIds(simulationId);
  if (!saved?.length) return null;
  const valid = new Set((states ?? []).map((state) => Number(state.id)));
  const ids = saved.filter((id) => valid.has(id));
  return ids.length > 0 ? ids : null;
}

export {
  clearSavedStateIds,
  readSavedStateIds,
  resolveSavedSelection,
  storageKey,
  writeSavedStateIds
};
