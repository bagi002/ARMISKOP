// Celije zone odgovornosti (Issue #660, REQ-SW-1246): drzava dijeli celije koje sama drzi.
// Konfederacija na mapi nema svoje holderKeys — teritoriju drze clanice — pa zona vojske KF
// pokriva celije clanica i celije koje KF sama drzi.

function resolveZoneHolderIds(stateId, states = []) {
  const id = Number(stateId);
  const ids = new Set([id]);
  for (const state of states ?? []) {
    if (Number(state.confederationId) === id) ids.add(Number(state.id));
  }
  return ids;
}

function holderKeySet(stateId, states) {
  return new Set([...resolveZoneHolderIds(stateId, states)].map(String));
}

export { holderKeySet, resolveZoneHolderIds };
