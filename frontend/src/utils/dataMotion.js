import { TURN_ADVANCED_EVENT } from './chronicleUi.js';
import { isMotionReduced } from './motionPreference.js';
import { SIMULATION_CHANGED_EVENT } from './simulationChangeEvents.js';

// Vidljiva promjena podataka (REQ-SW-1414, Issue #903). Pokret prati samo stvarnu promjenu partije (radnja ili potez), ne
// promjenu filtera, perioda ili nacrta. Poslije poteza se sadržaj ponovo montira, pa posljednja prikazana vrijednost
// kratko ostaje ovdje; bez nje bi svaki ekran poslije poteza izgledao kao prvo učitavanje.
const FRESH_MS = 15000;
const COUNT_MS = 600;
// Dok ovi ekrani pokrivaju igru, pokret čeka: igrač ga inače ne bi vidio.
const COVER_SELECTOR = '[data-turn-dialog], .chronicle-modal, .turn-report';

const remembered = new Map();
let changedAt = -Infinity;

for (const name of [SIMULATION_CHANGED_EVENT, TURN_ADVANCED_EVENT]) {
  globalThis.addEventListener?.(name, () => { changedAt = Date.now(); });
}

const isFreshChange = () => Date.now() - changedAt < FRESH_MS;
const isCovered = () => Boolean(globalThis.document?.querySelector?.(COVER_SELECTOR));
const canAnimate = () => typeof globalThis.requestAnimationFrame === 'function' && !isMotionReduced();
const scopedKey = (key) => `${globalThis.location?.pathname ?? ''}|${key}`;

// isLive: element je još na ekranu, pa zapis ne zastarijeva. Pri ponovnom montiranju novi element čita prije odjave starog.
function rememberShown(key, value, { isLive = false } = {}) {
  if (!key || value === undefined) return;
  const now = Date.now();
  remembered.forEach((entry, name) => { if (now - entry.at > FRESH_MS) remembered.delete(name); });
  remembered.set(scopedKey(key), { value, at: isLive ? Infinity : now });
}

function recallShown(key) {
  const entry = key ? remembered.get(scopedKey(key)) : null;
  return entry && Date.now() - entry.at <= FRESH_MS ? entry.value : undefined;
}

// Vrijednost u trenutku `elapsed`: brzo krene, mirno stane, a na kraju je tačno cilj.
function countValue(from, to, elapsed, duration = COUNT_MS) {
  if (elapsed >= duration) return to;
  const progress = Math.max(0, elapsed) / duration;
  return from + (to - from) * (1 - (1 - progress) ** 3);
}

export { COUNT_MS, canAnimate, countValue, isCovered, isFreshChange, recallShown, rememberShown };
