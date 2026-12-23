import { clearInFlightGets } from '../api/sharedGetRequest.js';
import { announceSimulationChange, isSimulationChange } from './simulationChangeEvents.js';
import { clearScreenMemory } from './screenMemory.js';
import { installSharedCacheInvalidation, invalidateSimulationCache } from './simulationSharedCache.js';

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
  clearInFlightGets(simulationId);
  invalidateSimulationCache(simulationId);
  clearScreenMemory(simulationId);
  globalThis.dispatchEvent?.(new CustomEvent(SEAT_EVENT, { detail: { simulationId: Number(simulationId), playerId } }));
}

// Nasumicna oznaka ovog pregledaca (REQ-SW-583); bez naloga, samo da se vidi ko drzi sjediste.
const CLIENT_KEY = 'armiskop.client-id';
let memoryClientId = null;

function createClientId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// Bez localStorage-a (privatni prozor, blokirano skladiste) oznaka zivi u memoriji do zatvaranja stranice.
function readClientId() {
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      const stored = storage.getItem(CLIENT_KEY);
      if (stored) return stored;
      const created = memoryClientId ?? createClientId();
      storage.setItem(CLIENT_KEY, created);
      memoryClientId = created;
      return created;
    }
  } catch {
    // Pada se na memorijsku oznaku ispod.
  }
  memoryClientId = memoryClientId ?? createClientId();
  return memoryClientId;
}

function resolveRequestUrl(input) {
  if (typeof input === 'string') return input;
  return input?.url ?? String(input ?? '');
}

// Svaki zahtev ka simulaciji nosi izabranog igraca; backend ga ignorise u obicnoj simulaciji.
// Uspjesna izmjena partije javlja signal da okvir igre osvjezi HUD (REQ-SW-1323) i briše zahtjeve/keš te partije (#924).
function installMultiplayerFetch() {
  installSharedCacheInvalidation();
  if (!globalThis.fetch || globalThis.fetch.armiskopMultiplayer) return;
  const originalFetch = globalThis.fetch.bind(globalThis);
  const wrappedFetch = (input, init = {}) => {
    const url = resolveRequestUrl(input);
    const match = SIMULATION_URL_PATTERN.exec(url);
    if (!match) return originalFetch(input, init);
    const playerId = readSeat(match[1]);
    const headers = new Headers(init.headers ?? (typeof input === 'object' ? input.headers : undefined));
    headers.set('X-Client-Id', readClientId());
    if (playerId) headers.set('X-Player-Id', String(playerId));
    const method = init.method ?? (typeof input === 'object' ? input.method : 'GET');
    return originalFetch(input, { ...init, headers }).then((response) => {
      if (response?.ok && isSimulationChange(method, url)) {
        clearInFlightGets(match[1]);
        invalidateSimulationCache(match[1], ['simulation', 'map']);
        clearScreenMemory(match[1]);
        announceSimulationChange(match[1], { method, url, status: response.status });
      }
      return response;
    });
  };
  wrappedFetch.armiskopMultiplayer = true;
  globalThis.fetch = wrappedFetch;
}

function announceProposal(proposal) {
  globalThis.dispatchEvent?.(new CustomEvent(PROPOSAL_EVENT, { detail: proposal }));
}

// Zahtjev za meko osvjezavanje posle poteza (REQ-SW-577).
const TURN_REFRESH_EVENT = 'armiskop:turn-refresh';

function requestTurnRefresh() {
  globalThis.dispatchEvent?.(new CustomEvent(TURN_REFRESH_EVENT));
}

export {
  PROPOSAL_EVENT,
  SEAT_EVENT,
  TURN_REFRESH_EVENT,
  announceProposal,
  installMultiplayerFetch,
  readClientId,
  readSeat,
  requestTurnRefresh,
  writeSeat
};
