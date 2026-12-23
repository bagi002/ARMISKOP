// Poruka učitavanja se vidi tek kad čekanje traje duže od ovoga (REQ-SW-1420, #1007), računato od otvaranja ekrana: vrijeme
// u kojem je prethodni ekran bio zadržan ne odlaže poruku još jednom.
const LOADING_DELAY_MS = 400;
const NAVIGATION_WINDOW_MS = 1000;
let navigationAt = null;

function markNavigation(now = Date.now()) {
  navigationAt = now;
}

function remainingLoadingDelay(now = Date.now()) {
  const elapsed = navigationAt === null ? null : now - navigationAt;
  return elapsed === null || elapsed > NAVIGATION_WINDOW_MS ? LOADING_DELAY_MS : Math.max(0, LOADING_DELAY_MS - elapsed);
}

export { LOADING_DELAY_MS, NAVIGATION_WINDOW_MS, markNavigation, remainingLoadingDelay };
