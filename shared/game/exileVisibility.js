import { resolveModeCapabilities } from './gameModes.js';

// Vlada u egzilu (država bez ijedne ćelije teritorije) se igraču ne prikazuje u tabeli država ni u statistici
// (REQ-SW-1140). Pravilo prati maglu rata: važi samo u modovima sa fogOfWar (Samostalna i Mrežna igra),
// a svoju državu igrač uvijek vidi. GM i GM multiplayer vide sve države.
function hidesExileGovernments(mode) {
  return resolveModeCapabilities(mode).fogOfWar === true;
}

function resolveHiddenExileIds({ mode, exileStateIds, ownIds = [] }) {
  if (!hidesExileGovernments(mode)) return new Set();
  const own = new Set([...ownIds].map(Number));
  return new Set([...(exileStateIds ?? [])].map(Number).filter((stateId) => !own.has(stateId)));
}

// Zapis države iz /simulations/:id nosi isExile; isOwn(stateId) kaže da li je država igračeva.
function isHiddenExileState(state, { mode, isOwn = () => false } = {}) {
  return Boolean(state?.isExile) && hidesExileGovernments(mode) && !isOwn(state.id);
}

export { hidesExileGovernments, isHiddenExileState, resolveHiddenExileIds };
