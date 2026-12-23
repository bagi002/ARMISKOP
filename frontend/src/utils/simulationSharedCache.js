import { readSeatForSimulation } from '../api/sharedGetRequest.js';
import { clearScreenMemory } from './screenMemory.js';

// Jedno mjesto za dijeljenje učitanog zapisa partije, posljednje Hronike i mape po (partija, mjesto) (REQ-SW-1405, #924).
// Promjena mjesta, poteza ili stanja partije odmah briše zapis, pa podaci jednog igrača nikad ne cure drugom.
const TTL_MS = {
  simulation: 30_000,
  latestChronicle: 60_000,
  map: 60_000
};
const entries = new Map();
let listenersInstalled = false;

function buildKey(scope, simulationId, seat) {
  const effectiveSeat = seat !== undefined ? seat : readSeatForSimulation(simulationId);
  return `${scope}|${simulationId}|${effectiveSeat ?? 'gm'}`;
}

function readSharedRecord(scope, simulationId, seat = undefined, now = () => Date.now()) {
  if (!simulationId) return null;
  const key = buildKey(scope, simulationId, seat);
  const entry = entries.get(key);
  if (!entry) return null;
  const ttl = TTL_MS[scope] ?? 0;
  if (ttl > 0 && now() - entry.at >= ttl) {
    entries.delete(key);
    return null;
  }
  return entry.record;
}

function writeSharedRecord(scope, simulationId, record, seat = undefined, now = () => Date.now()) {
  if (!simulationId) return;
  entries.set(buildKey(scope, simulationId, seat), { record, at: now() });
}

function invalidateSimulationCache(simulationId = null, scopes = null) {
  if (simulationId === null || simulationId === undefined) {
    entries.clear();
    return;
  }
  const simToken = `|${simulationId}|`;
  for (const key of entries.keys()) {
    if (!key.includes(simToken)) continue;
    if (!scopes || scopes.some((scope) => key.startsWith(`${scope}|`))) entries.delete(key);
  }
}

function installSharedCacheInvalidation() {
  if (listenersInstalled || typeof globalThis.addEventListener !== 'function') return;
  listenersInstalled = true;
  globalThis.addEventListener('armiskop:multiplayer-seat', (event) => {
    invalidateSimulationCache(event.detail?.simulationId);
  });
  globalThis.addEventListener('armiskop:turn-advanced', (event) => {
    invalidateSimulationCache(event.detail?.simulationId);
    clearScreenMemory(event.detail?.simulationId);
  });
  globalThis.addEventListener('armiskop:simulation-changed', (event) => {
    invalidateSimulationCache(event.detail?.simulationId, ['simulation', 'map']);
  });
}

export {
  installSharedCacheInvalidation,
  invalidateSimulationCache,
  readSharedRecord,
  writeSharedRecord
};
