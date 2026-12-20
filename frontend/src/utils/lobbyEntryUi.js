// Ulazak iz cekaonice (REQ-SW-617) vazi dok je stranica otvorena: osvjezavanje ili "Nastavi" ponovo
// prolazi kroz cekaonicu, a navigacija unutar partije ne.
const entered = new Set();

function entryKey(simulationId, playerId) {
  return `${Number(simulationId)}:${Number(playerId)}`;
}

function hasEnteredLobby(simulationId, playerId) {
  return entered.has(entryKey(simulationId, playerId));
}

function markLobbyEntered(simulationId, playerId) {
  entered.add(entryKey(simulationId, playerId));
}

function clearLobbyEntered(simulationId, playerId) {
  entered.delete(entryKey(simulationId, playerId));
}

export { clearLobbyEntered, hasEnteredLobby, markLobbyEntered };
