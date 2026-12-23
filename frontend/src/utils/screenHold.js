import { LOADING_DELAY_MS, markNavigation } from './loadingDelay.js';

// Zadržavanje prethodnog ekrana dok novi nije spreman (REQ-SW-1420): jedan zapis čekanja po adresi, jer React isto crtanje
// ponavlja dok čeka. Čekanje traje najviše LOADING_DELAY_MS; poslije toga se otvara novi ekran sa svojom porukom.
function createScreenHold({ isReady, preload, delay = LOADING_DELAY_MS, setTimer = setTimeout, mark = markNavigation }) {
  const waits = new Map();

  // Vraća obećanje dok treba čekati, a null kad se ekran smije otvoriti.
  function begin(key, screen) {
    const known = waits.get(key);
    if (known) return known.done ? null : known.promise;
    mark();
    if (isReady(screen)) return null;
    const wait = { done: false, promise: null };
    wait.promise = Promise.race([preload(screen), new Promise((resolve) => { setTimer(resolve, delay); })])
      .catch(() => {})
      .then(() => { wait.done = true; });
    waits.set(key, wait);
    return wait.promise;
  }

  // Ekran je otvoren: sljedeći prelazak na istu adresu ponovo provjerava podatke.
  function finish() {
    waits.clear();
  }

  return { begin, finish };
}

export { createScreenHold };
