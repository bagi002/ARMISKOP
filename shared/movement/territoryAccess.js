// Gdje se vojska smije kretati (REQ-SW-348, REQ-SW-366). relations (serijalizabilno, isto na serveru i klijentu):
// { enemies: { drzava: [drzave] }, allies: { drzava: [drzave] }, ownStates: { drzavaVojske: [drzave] },
//   passage: { drzava: [drzave] } }. U miru svoja teritorija i teritorija iz prava prolaza ili saveza;
// u ratu jos i teritorija neprijatelja i drzava na istoj strani rata.
function listOf(map, stateId) {
  return (map?.[String(stateId)] ?? []).map(Number);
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
  const enemies = resolveEnemyStates(relations, armyStateId);
  if (enemies.size > 0) {
    enemies.forEach((stateId) => allowed.add(stateId));
    listOf(relations.allies, armyStateId).forEach((stateId) => allowed.add(stateId));
  }
  return allowed;
}

// holderByCell: Map celija -> drzava koja je drzi; vraca isAllowed(cell) za A*.
function createCellAccess(holderByCell, relations, armyStateId) {
  const allowed = resolveAllowedHolders(relations, armyStateId);
  return (cell) => {
    const holder = holderByCell.get(cell);
    return holder !== undefined && holder !== null && allowed.has(Number(holder));
  };
}

export { createCellAccess, resolveAllowedHolders, resolveEnemyStates, resolveOwnStates };
