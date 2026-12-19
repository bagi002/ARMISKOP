// Povremeno očitavanje jednog podatka (REQ-SW-1187): u letu je najviše jedan zahtjev, naredni kreće `intervalMs` poslije
// završetka prethodnog, a zahtjev bez odgovora se prekida poslije `timeoutMs` i javlja kao greška. Bez `intervalMs` se
// očitava samo na zahtjev.
const RECORD_TIMEOUT_MS = 15000;
const TIMEOUT_MESSAGE = 'Računar koji je pokrenuo igru ne odgovara.';

// Završava se i kad `load` ne reaguje na prekid, pa niko ne čeka zauvijek.
function loadWithDeadline(load, { controller = new AbortController(), timeoutMs = RECORD_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(TIMEOUT_MESSAGE));
      controller.abort();
    }, timeoutMs);
    const settle = (finish) => (value) => {
      clearTimeout(timer);
      finish(value);
    };
    controller.signal.addEventListener('abort', () => settle(reject)(new Error('Zahtjev je prekinut.')), { once: true });
    load(controller.signal).then(settle(resolve), settle(reject));
  });
}

function createRecordPoller({ load, intervalMs, timeoutMs = RECORD_TIMEOUT_MS, onData, onError }) {
  let current = null;
  let timer = null;
  let isStopped = false;

  function schedule() {
    if (intervalMs) timer = setTimeout(refresh, intervalMs);
  }

  // Očitava odmah; zahtjev koji je još u letu se prekida i zamjenjuje. Vraća podatak, ili null ako nije uspjelo.
  async function refresh() {
    if (isStopped) return null;
    clearTimeout(timer);
    current?.abort();
    const controller = new AbortController();
    current = controller;
    let data = null;
    try {
      data = await loadWithDeadline(load, { controller, timeoutMs });
      if (current !== controller) return null;
      onData(data);
    } catch (error) {
      if (current !== controller) return null;
      onError(error);
    }
    schedule();
    return data;
  }

  // Prima noviji podatak koji je stigao drugim putem; zahtjev u letu bi ga prepisao starijim, pa se prekida.
  function accept(data) {
    if (isStopped) return;
    clearTimeout(timer);
    current?.abort();
    current = null;
    onData(data);
    schedule();
  }

  function stop() {
    isStopped = true;
    clearTimeout(timer);
    current?.abort();
    current = null;
  }

  return { accept, refresh, stop };
}

export { RECORD_TIMEOUT_MS, createRecordPoller, loadWithDeadline };
