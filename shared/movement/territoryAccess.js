// Gdje se vojska smije kretati (REQ-SW-348, REQ-SW-366, REQ-SW-555). relations (serijalizabilno):
// { enemies, allies, ownStates, passage, freeMapStates?, guerrillaHosts? }. U miru svoja + prolaz/savez;
// u ratu jos neprijatelji i saveznici. freeMapStates (UN): bilo koja drzana celija.
// guerrillaHosts: vlada u egzilu smije na celije drzave jurisdikcije (gerila, REQ-SW-698).
function listOf(map, stateId) {
  return (map?.[String(stateId)] ?? []).map(Number);
}

function hasFreeMap(relations, armyStateId) {
  return (relations.freeMapStates ?? []).map(Number).includes(Number(armyStateId));
}

function resolveOwnStates(relations, armyStateId) {
  const own = listOf(relations.ownStates, armyStateId);
  return new Set(own.length ? own : [Number(armyStateId)]);
}

function resolveEnemyStates(relations, armyStateId) {
  return new Set(listOf(relations.enemies, armyStateId));
}

function resolveAllowedHolders(relations, armyStateId) {
  const allowed = resolveOwnStates(relations, armyStateId);
  listOf(relations.passage, armyStateId).forEach((stateId) => allowed.add(stateId));
  listOf(relations.guerrillaHosts, armyStateId).forEach((stateId) => allowed.add(stateId));
  const enemies = resolveEnemyStates(relations, armyStateId);
  if (enemies.size > 0) {
    enemies.forEach((stateId) => allowed.add(stateId));
    listOf(relations.allies, armyStateId).forEach((stateId) => allowed.add(stateId));
  }
  return allowed;
}

// holderByCell: Map celija -> drzava koja je drzi; vraca isAllowed(cell) za A*.
function createCellAccess(holderByCell, relations, armyStateId) {
  if (hasFreeMap(relations, armyStateId)) {
    return (cell) => {
      const holder = holderByCell.get(cell);
      return holder !== undefined && holder !== null;
    };
  }
  const allowed = resolveAllowedHolders(relations, armyStateId);
  return (cell) => {
    const holder = holderByCell.get(cell);
    return holder !== undefined && holder !== null && allowed.has(Number(holder));
  };
}

// Rezervni sastav na putu (REQ-SW-949): svoja, saveznicka i teritorija sa pravom prolaza, nikad neprijateljska.
function createReserveAccess(holderByCell, relations, armyStateId) {
  if (hasFreeMap(relations, armyStateId)) return createCellAccess(holderByCell, relations, armyStateId);
  const allowed = resolveAllowedHolders({ ...relations, enemies: {} }, armyStateId);
  listOf(relations.allies, armyStateId).forEach((stateId) => allowed.add(stateId));
  resolveEnemyStates(relations, armyStateId).forEach((stateId) => allowed.delete(stateId));
  return (cell) => {
    const holder = holderByCell.get(cell);
    return holder !== undefined && holder !== null && allowed.has(Number(holder));
  };
}

export { createCellAccess, createReserveAccess, resolveAllowedHolders, resolveEnemyStates, resolveOwnStates };
