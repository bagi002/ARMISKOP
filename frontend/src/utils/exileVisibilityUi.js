import { isHiddenExileState } from '../../../shared/game/exileVisibility.js';

// Države koje igrač vidi u tabeli država (REQ-SW-1142): vlada u egzilu je skrivena u Samostalnoj i Mrežnoj
// igri, osim ako je igračeva; GM vidi sve.
function listPlayerVisibleStates(states, { mode, ownsState } = {}) {
  const isOwn = (stateId) => Boolean(ownsState?.(stateId));
  return (states ?? []).filter((state) => !isHiddenExileState(state, { mode, isOwn }));
}

export { listPlayerVisibleStates };
