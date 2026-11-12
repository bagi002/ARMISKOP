import { AsyncLocalStorage } from 'node:async_hooks';

// Kes jedne AI faze poteza (REQ-SW-476): mapa i susjedstvo se u fazi ne mijenjaju, pa ih planovi svih opcija i
// drzava dijele. Van withPhaseCache svaki poziv cita svjeze; radnja koja mijenja mapu poziva invalidatePhaseCache.
const storage = new AsyncLocalStorage();

function withPhaseCache(task) {
  return storage.run(new Map(), task);
}

// Vrijednost se kesira kao promise; neuspjelo citanje se ne pamti.
function cachedInPhase(key, loader) {
  const store = storage.getStore();
  if (!store) return loader();
  if (!store.has(key)) {
    const pending = Promise.resolve().then(loader);
    pending.catch(() => store.delete(key));
    store.set(key, pending);
  }
  return store.get(key);
}

function invalidatePhaseCache() {
  storage.getStore()?.clear();
}

export { cachedInPhase, invalidatePhaseCache, withPhaseCache };
