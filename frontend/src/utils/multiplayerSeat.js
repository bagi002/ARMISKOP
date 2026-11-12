const SEAT_KEY_PREFIX = 'armiskop.multiplayer.seat.';
const SEAT_EVENT = 'armiskop:multiplayer-seat';
const PROPOSAL_EVENT = 'armiskop:multiplayer-proposal';
const SIMULATION_URL_PATTERN = /\/api\/simulations\/(\d+)(?:[/?]|$)/;

function readSeat(simulationId) {
  const value = Number(globalThis.localStorage?.getItem(`${SEAT_KEY_PREFIX}${simulationId}`));
  return Number.isInteger(value) && value > 0 ? value : null;
}

function writeSeat(simulationId, playerId) {
  const key = `${SEAT_KEY_PREFIX}${simulationId}`;
  if (playerId) globalThis.localStorage?.setItem(key, String(playerId));
  else globalThis.localStorage?.removeItem(key);
  globalThis.dispatchEvent?.(new CustomEvent(SEAT_EVENT, { detail: { simulationId: Number(simulationId), playerId } }));
}

function resolveRequestUrl(input) {
  if (typeof input === 'string') return input;
  return input?.url ?? String(input ?? '');
}

// Svaki zahtev ka simulaciji nosi izabranog igraca; backend ga ignorise u obicnoj simulaciji.
function installMultiplayerFetch() {
  if (!globalThis.fetch || globalThis.fetch.armiskopMultiplayer) return;
  const originalFetch = globalThis.fetch.bind(globalThis);
  const wrappedFetch = (input, init = {}) => {
    const match = SIMULATION_URL_PATTERN.exec(resolveRequestUrl(input));
    const playerId = match ? readSeat(match[1]) : null;
    if (!playerId) return originalFetch(input, init);
    const headers = new Headers(init.headers ?? (typeof input === 'object' ? input.headers : undefined));
    headers.set('X-Player-Id', String(playerId));
    return originalFetch(input, { ...init, headers });
  };
  wrappedFetch.armiskopMultiplayer = true;
  globalThis.fetch = wrappedFetch;
}

function announceProposal(proposal) {
  globalThis.dispatchEvent?.(new CustomEvent(PROPOSAL_EVENT, { detail: proposal }));
}

export { PROPOSAL_EVENT, SEAT_EVENT, announceProposal, installMultiplayerFetch, readSeat, writeSeat };
