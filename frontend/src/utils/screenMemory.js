import { readSeatForSimulation } from '../api/sharedGetRequest.js';

// Posljednji podaci otvorenih ekrana (REQ-SW-1420, #1007): povratak na ekran odmah prikazuje ono što je igrač već vidio,
// a novi podaci stižu u pozadini. Zapis pripada partiji i sjedištu, pa podaci jednog igrača nikad ne pređu drugom; radnja,
// novi potez i promjena sjedišta brišu zapise partije. `source` je { key, simulationId, load } iz `screenRecords.js`.
const MAX_ENTRIES = 80;
// Podatak koji je upravo stigao (najava pokazivačem, otvaranje ekrana) ne traži se ponovo pri prvom prikazu.
const RECENT_MS = 5000;
// Najava i ekran dijele zahtjev u toku; zahtjev bez odgovora poslije ovoga se više ne čeka, nego se šalje novi.
const SHARE_MS = 10_000;
const entries = new Map();
const pending = new Map();
const generations = new Map();
// Odgovori na zahtjeve poslate prije radnje ili poteza: prikazuju se kao i ranije, ali se ne pamte.
const outdated = new WeakSet();

const memoryKey = ({ key, simulationId }) => `${readSeatForSimulation(simulationId) ?? 'gm'}|${key}`;
const generationOf = (simulationId) => `${generations.get('*') ?? 0}:${generations.get(String(simulationId)) ?? 0}`;
const isObject = (value) => typeof value === 'object' && value !== null;

function readScreenRecord(source) {
  return (source ? entries.get(memoryKey(source))?.record : null) ?? null;
}

// `recent: false` znači da zapis smije biti prikazan, ali prvi prikaz ekrana ipak traži novi.
function writeScreenRecord(source, record, { recent = true, now = Date.now() } = {}) {
  if (!source) return;
  const key = memoryKey(source);
  if (isObject(record) && outdated.has(record)) return;
  entries.delete(key);
  if (record === null || record === undefined) return;
  entries.set(key, { record, at: recent ? now : 0 });
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
}

function hasScreenRecord(source) {
  return readScreenRecord(source) !== null;
}

// Isti odgovor zadržava isti objekat, pa se ekran koji je već nacrtan ne crta ponovo i nacrt u formi ostaje.
function keepSame(previous, next) {
  if (!previous || previous === next) return next;
  try {
    return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
  } catch {
    return next;
  }
}

async function requestRecord(source, now) {
  const started = generationOf(source.simulationId);
  const loaded = await source.load();
  if (started !== generationOf(source.simulationId)) {
    if (isObject(loaded)) outdated.add(loaded);
    return loaded;
  }
  const record = keepSame(readScreenRecord(source), loaded);
  writeScreenRecord(source, record, { now: now() });
  return record;
}

function loadScreenRecord(source, { recent = false, now = Date.now } = {}) {
  const key = memoryKey(source);
  const known = entries.get(key);
  if (recent && known && now() - known.at < RECENT_MS) return Promise.resolve(known.record);
  const shared = pending.get(key);
  if (shared && now() - shared.at < SHARE_MS) return shared.promise;
  const request = { at: now(), promise: null };
  request.promise = requestRecord(source, now).finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });
  pending.set(key, request);
  return request.promise;
}

function clearScreenMemory(simulationId = null) {
  const scope = simulationId === null || simulationId === undefined ? '*' : String(simulationId);
  generations.set(scope, (generations.get(scope) ?? 0) + 1);
  if (scope === '*') {
    entries.clear();
    pending.clear();
    return;
  }
  for (const store of [entries, pending]) {
    for (const key of store.keys()) if (key.includes(`|/simulations/${scope}/`)) store.delete(key);
  }
}

export { MAX_ENTRIES, RECENT_MS, clearScreenMemory, hasScreenRecord, loadScreenRecord, readScreenRecord, writeScreenRecord };
