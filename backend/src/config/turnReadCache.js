// Kes citanja unutar obracuna poteza (REQ-SW-742): ista SELECT naredba sa istim parametrima, bez ijednog upisa
// izmedju, vraca isti rezultat - pa se ne ponavlja put do SQLite-a. Svaki upis (i pocetak i kraj) pravi novu epohu
// i prazni kes, tako da kesirani red nikad nije stariji od poslednjeg upisa. Redovi se vracaju kao kopije.
const READ_PATTERN = /^\s*(?:SELECT|WITH)\b/i;
const WRITE_PATTERN = /\b(?:INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|PRAGMA)\b/i;
// Rezultat zavisi od sata ili slucajnog broja, pa se ne sme ponavljati.
const VOLATILE_PATTERN = /\b(?:CURRENT_TIMESTAMP|CURRENT_DATE|CURRENT_TIME|RANDOM|RANDOMBLOB|DATETIME|DATE|TIME|JULIANDAY|STRFTIME|CHANGES|LAST_INSERT_ROWID|TOTAL_CHANGES)\b|'now'/i;

let depth = 0;
let epoch = 0;
let cache = new Map();
const stats = { hits: 0, misses: 0 };

function buildKey(query, params) {
  let key = query;
  for (const value of params) {
    const type = typeof value;
    if (value !== null && type !== 'string' && type !== 'number' && type !== 'boolean') return null;
    key += `\u0000${type}:${String(value)}`;
  }
  return key;
}

function copyRows(rows) {
  return rows.map((row) => ({ ...row }));
}

function invalidateReadCache() {
  epoch += 1;
  if (cache.size > 0) cache = new Map();
}

function isReadCacheActive() {
  return depth > 0;
}

// Poziva se pre i posle svake naredbe koja nije cisto citanje.
function noteWrite() {
  invalidateReadCache();
}

function isCacheableRead(query, params) {
  return Array.isArray(params) && READ_PATTERN.test(query) && !WRITE_PATTERN.test(query) && !VOLATILE_PATTERN.test(query);
}

// Vraca { rows } ako je pogodak, ili { store(rows) } kada rezultat treba upisati posle citanja.
function lookupRead(query, params) {
  if (depth === 0) return null;
  if (!isCacheableRead(query, params)) {
    noteWrite();
    return { store: noteWrite };
  }
  const key = buildKey(query, params);
  if (key === null) return null;
  const cached = cache.get(key);
  if (cached !== undefined) {
    stats.hits += 1;
    return { rows: copyRows(cached) };
  }
  stats.misses += 1;
  const issuedEpoch = epoch;
  return {
    store(rows) {
      if (issuedEpoch === epoch && depth > 0) cache.set(key, copyRows(rows));
    }
  };
}

async function withTurnReadCache(work) {
  invalidateReadCache();
  depth += 1;
  try {
    return await work();
  } finally {
    depth -= 1;
    invalidateReadCache();
  }
}

function getReadCacheStats() {
  return { ...stats };
}

export { getReadCacheStats, isReadCacheActive, lookupRead, noteWrite, withTurnReadCache };
