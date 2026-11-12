// Filter po drzavi na listama (gradovi, fabrike, univerziteti, inzenjeri): izbor konfederacije
// obuhvata nju i sve njene clanice (REQ-SW-479).
function resolveStateFilterIds(states, stateId) {
  if (!stateId) return null;
  const selected = (states ?? []).find((state) => String(state.id) === String(stateId));
  return new Set([String(stateId), ...(selected?.memberIds ?? []).map(String)]);
}

function matchesStateFilter(stateIds, ...candidateIds) {
  return !stateIds || candidateIds.some((id) => id !== null && id !== undefined && stateIds.has(String(id)));
}

function stateFilterLabel(state) {
  return state.isConfederation ? `${state.name} (konfederacija)` : state.name;
}

export { matchesStateFilter, resolveStateFilterIds, stateFilterLabel };
