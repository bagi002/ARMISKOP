import { AsyncLocalStorage } from 'node:async_hooks';

// Kes citanja unutar obracuna poteza (REQ-SW-742): ista SELECT naredba sa istim parametrima, bez ijednog upisa
// izmedju, vraca isti rezultat - pa se ne ponavlja put do SQLite-a. Kes je vezan za asinhroni kontekst jednog
// obracuna (AsyncLocalStorage): poziv van tog konteksta ga ne cita i ne puni. Svaki upis na zajednickoj konekciji
// (iz bilo kojeg konteksta, i pocetak i kraj) prazni kes svih aktivnih obracuna, pa kesirani red nikad nije
// stariji od poslednjeg upisa. Redovi se vracaju kao kopije.
const READ_PATTERN = /^\s*(?:SELECT|WITH)\b/i;
const WRITE_PATTERN = /\b(?:INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|PRAGMA)\b/i;
// Rezultat zavisi od sata ili slucajnog broja, pa se ne sme ponavljati.
const VOLATILE_PATTERN = /\b(?:CURRENT_TIMESTAMP|CURRENT_DATE|CURRENT_TIME|RANDOM|RANDOMBLOB|DATETIME|DATE|TIME|JULIANDAY|STRFTIME|CHANGES|LAST_INSERT_ROWID|TOTAL_CHANGES)\b|'now'/i;

const storage = new AsyncLocalStorage();
const activeContexts = new Set();
const stats = { hits: 0, misses: 0 };

function createContext() {
  return { epoch: 0, cache: new Map() };
}

// Jednoznacno kodiranje: JSON liste [upit, [[tip, vrijednost], ...]]; razdjelnici u tekstu ne mogu izazvati sudar.
function buildKey(query, params) {
  const typed = [];
  for (const value of params) {
    const type = typeof value;
    if (value !== null && type !== 'string' && type !== 'number' && type !== 'boolean') return null;
    // String(-0), NaN i Infinity se razlikuju od JSON brojeva, pa se brojevi kodiraju kao tekst.
    typed.push([value === null ? 'null' : type, value === null ? null : String(value)]);
  }
  return JSON.stringify([query, typed]);
}

function copyRows(rows) {
  return rows.map((row) => ({ ...row }));
}

// Poziva se pre i posle svake naredbe koja nije cisto citanje, iz bilo kojeg konteksta.
function noteWrite() {
  for (const context of activeContexts) {
    context.epoch += 1;
    if (context.cache.size > 0) context.cache = new Map();
  }
}

function isCacheableRead(query, params) {
  return Array.isArray(params) && READ_PATTERN.test(query) && !WRITE_PATTERN.test(query) && !VOLATILE_PATTERN.test(query);
}

// Vraca null (bez kesa), { rows } kod pogotka, ili { store(rows) } kada rezultat treba upisati posle citanja.
function lookupRead(query, params) {
  if (!isCacheableRead(query, params)) {
    noteWrite();
    return { store: noteWrite };
  }
  const context = storage.getStore();
  if (context === undefined) return null;
  const key = buildKey(query, params);
  if (key === null) return null;
  const cached = context.cache.get(key);
  if (cached !== undefined) {
    stats.hits += 1;
    return { rows: copyRows(cached) };
  }
  stats.misses += 1;
  const issuedEpoch = context.epoch;
  return {
    store(rows) {
      if (issuedEpoch === context.epoch && activeContexts.has(context)) context.cache.set(key, copyRows(rows));
    }
  };
}

async function withTurnReadCache(work) {
  const context = createContext();
  activeContexts.add(context);
  try {
    return await storage.run(context, work);
  } finally {
    activeContexts.delete(context);
  }
}

function getReadCacheStats() {
  return { ...stats };
}

export { getReadCacheStats, lookupRead, noteWrite, withTurnReadCache };
