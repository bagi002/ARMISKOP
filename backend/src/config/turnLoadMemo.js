import { AsyncLocalStorage } from 'node:async_hooks';

// Pamcenje izvedenih rezultata u potezu (REQ-SW-792): cist ucitavac (samo citanja i racun) vraca isti zamrznut
// rezultat dok se ne upise u neku od tabela koje je stvarno citao. Tabele se biljeze same, iz naredbi poslatih
// tokom ucitavanja, pa ih pozivalac ne navodi. Ucitavac koji upisuje ili cita sat/RANDOM se ne pamti.
const tracking = new AsyncLocalStorage();

function createLoadState() {
  // results: kljuc -> { value, words }; readers: rijec iz upita -> kljucevi; pending: ucitavanja u toku.
  return { results: new Map(), readers: new Map(), pending: new Set() };
}

function eachTracker(visit) {
  for (let tracker = tracking.getStore(); tracker; tracker = tracker.parent) visit(tracker);
}

function noteReadWords(words) {
  eachTracker((tracker) => words.forEach((word) => tracker.words.add(word)));
}

function noteUnrepeatable() {
  eachTracker((tracker) => { tracker.valid = false; });
}

function clearLoads(state, tables = null) {
  if (tables === null) {
    state.results.clear();
    state.readers.clear();
    state.pending.forEach((tracker) => { tracker.valid = false; });
    return;
  }
  for (const table of tables) {
    for (const key of state.readers.get(table) ?? []) state.results.delete(key);
    state.readers.delete(table);
    state.pending.forEach((tracker) => {
      if (tracker.words.has(table)) tracker.valid = false;
    });
  }
}

function rejectChange() {
  throw new TypeError('Rezultat iz kesa poteza je zajednički i ne smije se mijenjati.');
}

function freezeCollection(collection) {
  for (const method of ['set', 'add', 'delete', 'clear']) {
    if (method in collection) Object.defineProperty(collection, method, { value: rejectChange });
  }
  return Object.freeze(collection);
}

// Zajednicki rezultat je samo za citanje: izmjena baca gresku umjesto da tiho pokvari sljedecu odluku.
function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  if (value instanceof Map) {
    value.forEach((entry, key) => { deepFreeze(key); deepFreeze(entry); });
    return freezeCollection(value);
  }
  if (value instanceof Set) {
    value.forEach(deepFreeze);
    return freezeCollection(value);
  }
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

async function memoizeLoad(state, key, loader) {
  const known = state.results.get(key);
  if (known) {
    noteReadWords(known.words);
    return known.value;
  }
  const tracker = { parent: tracking.getStore() ?? null, words: new Set(), valid: true };
  state.pending.add(tracker);
  try {
    const value = deepFreeze(await tracking.run(tracker, loader));
    if (tracker.valid) {
      state.results.set(key, { value, words: tracker.words });
      for (const word of tracker.words) {
        if (!state.readers.has(word)) state.readers.set(word, new Set());
        state.readers.get(word).add(key);
      }
    }
    return value;
  } finally {
    state.pending.delete(tracker);
  }
}

export { clearLoads, createLoadState, memoizeLoad, noteReadWords, noteUnrepeatable };
