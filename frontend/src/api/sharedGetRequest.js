// Dijeljenje istovremenih GET zahtjeva u toku po adresi i mjestu igrača (REQ-SW-1405, #924).
// Ovo nije keš: unos se briše čim se zahtjev završi, pa novi poziv poslije odgovora uvijek ide na server.
const SEAT_KEY_PREFIX = 'armiskop.multiplayer.seat.';
const inFlight = new Map();

function readSeatForSimulation(simulationId) {
  if (!simulationId) return null;
  try {
    const value = Number(globalThis.localStorage?.getItem(`${SEAT_KEY_PREFIX}${simulationId}`));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function buildRequestKey(url, simulationId, seat) {
  const effectiveSeat = seat !== undefined ? seat : readSeatForSimulation(simulationId);
  return `${effectiveSeat ?? 'gm'}|${url}`;
}

function shareInFlightGet(url, loader, { simulationId = null, seat = undefined, signal = undefined } = {}) {
  const key = buildRequestKey(url, simulationId, seat);
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? Object.assign(new Error('Zahtjev je prekinut.'), { name: 'AbortError' }));
  }
  let entry = inFlight.get(key);
  if (!entry) {
    const created = { promise: null, consumers: 0 };
    let started;
    try {
      started = Promise.resolve(loader());
    } catch (error) {
      started = Promise.reject(error);
    }
    const raw = started.finally(() => {
      if (inFlight.get(key) === created) inFlight.delete(key);
    });
    // Spriječiti unhandledRejection ako jedini primalac odustane prije nego što zahtjev završi.
    raw.catch(() => {});
    created.promise = raw;
    entry = created;
    inFlight.set(key, created);
  }
  const activeEntry = entry;
  activeEntry.consumers += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeEntry.consumers -= 1;
    if (activeEntry.consumers <= 0 && inFlight.get(key) === activeEntry) inFlight.delete(key);
  };
  if (!signal) return activeEntry.promise.finally(release);
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      release();
      reject(signal.reason ?? Object.assign(new Error('Zahtjev je prekinut.'), { name: 'AbortError' }));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    activeEntry.promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        release();
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        release();
        reject(error);
      }
    );
  });
}

function clearInFlightGets(simulationId = null) {
  if (simulationId === null || simulationId === undefined) {
    inFlight.clear();
    return;
  }
  const token = `/simulations/${simulationId}`;
  for (const key of inFlight.keys()) {
    if (key.includes(`${token}/`) || key.endsWith(token)) inFlight.delete(key);
  }
}

export { clearInFlightGets, readSeatForSimulation, shareInFlightGet };
