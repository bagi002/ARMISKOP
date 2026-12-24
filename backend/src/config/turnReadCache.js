import { AsyncLocalStorage } from 'node:async_hooks';
import { clearLoads, createLoadState, memoizeLoad, noteReadWords, noteUnrepeatable } from './turnLoadMemo.js';
import { extractWords, loadTurnReadSchema, parseWrite } from './turnReadCacheSchema.js';

// Kes citanja unutar obracuna poteza (REQ-SW-742, REQ-SW-791): ista SELECT naredba sa istim parametrima vraca isti
// rezultat dok se ne upise u neku od tabela koje cita, pa se ne ponavlja put do SQLite-a. Kes je vezan za asinhroni
// kontekst jednog obracuna (AsyncLocalStorage): poziv van tog konteksta ga ne cita i ne puni. Upis na zajednickoj
// konekciji (iz bilo kojeg konteksta, i pocetak i kraj) brise iz svih aktivnih obracuna citanja pogodjenih tabela;
// ROLLBACK, DDL i neprepoznate naredbe brisu sve. Redovi se vracaju kao kopije.
const READ_PATTERN = /^\s*(?:SELECT|WITH)\b/i;
const WRITE_PATTERN = /\b(?:INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|PRAGMA)\b/i;
// Rezultat zavisi od sata, slucajnog broja ili internih SQLite tabela, pa se ne sme ponavljati.
const VOLATILE_PATTERN = /\b(?:CURRENT_TIMESTAMP|CURRENT_DATE|CURRENT_TIME|RANDOM|RANDOMBLOB|DATETIME|DATE|TIME|JULIANDAY|STRFTIME|CHANGES|LAST_INSERT_ROWID|TOTAL_CHANGES|SQLITE_\w+|PRAGMA_\w+)\b|'now'/i;
const MAX_KNOWN_QUERIES = 5000;

const storage = new AsyncLocalStorage();
const activeContexts = new Set();
const stats = { hits: 0, misses: 0 };
const knownQueries = new Map();
let schemaReader = null;

// Konekcija prijavljuje citanje mimo kesa; bez njega (ili bez seme) svaki upis brise cijeli kes.
function registerSchemaReader(readRows) {
  schemaReader = readRows;
}

function describeQuery(query) {
  let known = knownQueries.get(query);
  if (known === undefined) {
    const cacheable = READ_PATTERN.test(query) && !WRITE_PATTERN.test(query) && !VOLATILE_PATTERN.test(query);
    known = { cacheable, words: cacheable ? extractWords(query) : null, write: cacheable ? null : parseWrite(query) };
    if (knownQueries.size >= MAX_KNOWN_QUERIES) knownQueries.clear();
    knownQueries.set(query, known);
  }
  return known;
}

function createContext() {
  // results: upit -> (parametri -> redovi); readers: tabela -> upiti u kesu; pending: citanja u toku.
  return { schema: null, schemaChanged: false, results: new Map(), readers: new Map(), pending: new Set(), loads: createLoadState() };
}

// Jednoznacno kodiranje: JSON liste [[tip, vrijednost], ...]; razdjelnici u tekstu ne mogu izazvati sudar.
function buildKey(params) {
  const typed = [];
  for (const value of params) {
    const type = typeof value;
    if (value !== null && type !== 'string' && type !== 'number' && type !== 'boolean') return null;
    // String(-0), NaN i Infinity se razlikuju od JSON brojeva, pa se brojevi kodiraju kao tekst.
    typed.push([value === null ? 'null' : type, value === null ? null : String(value)]);
  }
  return JSON.stringify(typed);
}

function copyRows(rows) {
  return rows.map((row) => ({ ...row }));
}

function clearAll(context) {
  context.results.clear();
  context.readers.clear();
  context.pending.clear();
  clearLoads(context.loads);
}

function clearTables(context, tables) {
  clearLoads(context.loads, tables);
  for (const table of tables) {
    for (const known of context.readers.get(table) ?? []) context.results.delete(known);
    context.readers.delete(table);
    for (const read of context.pending) {
      if (read.known.words.has(table)) context.pending.delete(read);
    }
  }
}

function noteWriteInfo(write) {
  if (write.none) return;
  noteUnrepeatable();
  for (const context of activeContexts) {
    const affected = write.all ? null : context.schema?.affectedBy(write.table, write.deletes);
    if (affected) clearTables(context, affected);
    else clearAll(context);
    // Poslije DDL-a graf vise nije pouzdan: do kraja obracuna svaki upis brise sve.
    if (write.schema) {
      context.schema = null;
      context.schemaChanged = true;
    }
  }
}

const DDL_PATTERN = /^\s*(?:CREATE|DROP|ALTER|ATTACH|DETACH)\b/i;

// Poziva se pre i posle svake naredbe koja nije cisto citanje, iz bilo kojeg konteksta.
function noteWrite(query) {
  if (activeContexts.size === 0) return;
  const known = describeQuery(query);
  // SELECT poslat kroz run() ne mijenja nista, ali se radi sigurnosti tretira kao nepoznat upis.
  const write = known.write ?? { all: true };
  noteWriteInfo(write.all && DDL_PATTERN.test(query) ? { all: true, schema: true } : write);
}

function storeRows(context, known, key, rows) {
  if (!context.results.has(known)) {
    context.results.set(known, new Map());
    for (const word of known.words) {
      if (context.schema && !context.schema.tables.has(word)) continue;
      if (!context.readers.has(word)) context.readers.set(word, new Set());
      context.readers.get(word).add(known);
    }
  }
  context.results.get(known).set(key, copyRows(rows));
}

// Vraca null (bez kesa), { rows } kod pogotka, ili { store(rows) } kada rezultat treba upisati posle citanja.
function lookupRead(query, params) {
  if (activeContexts.size === 0) return null;
  const known = describeQuery(query);
  if (!known.cacheable) {
    // Cisto citanje koje se samo ne smije ponavljati (sat, RANDOM) nije upis.
    if (READ_PATTERN.test(query) && !WRITE_PATTERN.test(query)) {
      noteUnrepeatable();
      return null;
    }
    noteWrite(query);
    return { store: () => noteWrite(query) };
  }
  const context = storage.getStore();
  if (context === undefined || !Array.isArray(params) || !activeContexts.has(context)) return null;
  noteReadWords(known.words);
  const key = buildKey(params);
  if (key === null) return null;
  const cached = context.results.get(known)?.get(key);
  if (cached !== undefined) {
    stats.hits += 1;
    return { rows: copyRows(cached) };
  }
  stats.misses += 1;
  const read = { known };
  context.pending.add(read);
  return {
    store(rows) {
      // Upis u neku od tabela tokom citanja je uklonio zapis iz pending: rezultat se ne cuva.
      if (context.pending.delete(read) && activeContexts.has(context)) storeRows(context, known, key, rows);
    }
  };
}

// Sema se ucitava uporedo sa poslom; dok ne stigne (ili ako ne uspije) svaki upis brise cijeli kes.
async function attachSchema(context) {
  if (!schemaReader) return;
  try {
    const schema = await loadTurnReadSchema(schemaReader);
    if (!context.schemaChanged) context.schema = schema;
  } catch (error) {
    console.warn('Šema za keš poteza nije učitana; svaki upis briše cijeli keš:', error.message);
  }
}

async function withTurnReadCache(work) {
  const context = createContext();
  activeContexts.add(context);
  const schemaReady = attachSchema(context);
  try {
    return await storage.run(context, work);
  } finally {
    activeContexts.delete(context);
    await schemaReady;
  }
}

// Izvedeni rezultat cistog ucitavaca, zajednicki za cijeli obracun (REQ-SW-792). Van obracuna se ucitava svaki put.
// Dok sema nije poznata rezultat se ne pamti, jer tada svaki upis ionako brise sve.
function cachedTurnLoad(key, loader) {
  const context = storage.getStore();
  if (context === undefined || !activeContexts.has(context) || !context.schema) return loader();
  return memoizeLoad(context.loads, key, loader);
}

function getReadCacheStats() {
  return { ...stats };
}

export { cachedTurnLoad, getReadCacheStats, lookupRead, noteWrite, registerSchemaReader, withTurnReadCache };
