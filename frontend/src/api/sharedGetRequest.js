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

function raceWithSignal(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(signal.reason ?? Object.assign(new Error('Zahtjev je prekinut.'), { name: 'AbortError' }));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? Object.assign(new Error('Zahtjev je prekinut.'), { name: 'AbortError' }));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

function buildRequestKey(url, simulationId, seat) {
  const effectiveSeat = seat !== undefined ? seat : readSeatForSimulation(simulationId);
  return `${effectiveSeat ?? 'gm'}|${url}`;
}

function shareInFlightGet(url, loader, { simulationId = null, seat = undefined, signal = undefined } = {}) {
  const key = buildRequestKey(url, simulationId, seat);
  let promise = inFlight.get(key);
  if (!promise) {
    promise = Promise.resolve().then(loader).finally(() => {
      if (inFlight.get(key) === promise) inFlight.delete(key);
    });
    inFlight.set(key, promise);
  }
  return raceWithSignal(promise, signal);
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
