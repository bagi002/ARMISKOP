// Blok konfederacije u ratnoj napetosti (REQ-SW-1122): napad na clanicu je rat sa cijelim blokom.

function blocRootOf(confederationOf, stateId) {
  const id = Number(stateId);
  return confederationOf?.get(id) ?? id;
}

// Ista konfederacija / clanica+KF: ne biraju se za metu dok traje clanstvo.
function sameConfederationBloc(confederationOf, leftId, rightId) {
  return blocRootOf(confederationOf, leftId) === blocRootOf(confederationOf, rightId);
}

// Meta + njena konfederacija + sve clanice tog bloka (bez duplikata).
function resolveBlocStateIds(confederationOf, membersOf, stateId) {
  const id = Number(stateId);
  const confederationId = confederationOf?.get(id);
  if (confederationId !== undefined) {
    return [...new Set([confederationId, ...(membersOf?.get(confederationId) ?? []).map(Number)])];
  }
  const members = membersOf?.get(id);
  if (members?.length) return [...new Set([id, ...members.map(Number)])];
  return [id];
}

export { blocRootOf, resolveBlocStateIds, sameConfederationBloc };
