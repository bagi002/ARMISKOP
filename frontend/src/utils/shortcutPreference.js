// Jednokarakterne prečice partije (REQ-SW-1091): "single" (1–9, M, K, N, G, [ i ] bez dodatnog tastera), "shift" (isti tasteri
// uz Shift) ili "off". K, N i G daju glavne naredbe izabranoj jedinici (REQ-SW-1436). Esc, Enter, strelice i Alt+broj nisu jednokarakterne prečice i rade u svakom izboru.
const SHORTCUT_STORAGE_KEY = 'armiskop.shortcuts';
const SHORTCUT_MODES = Object.freeze(['single', 'shift', 'off']);

const CODE_TO_CHARACTER = Object.freeze({ KeyM: 'm', KeyK: 'k', KeyN: 'n', KeyG: 'g', BracketLeft: '[', BracketRight: ']' });

let activeMode = 'single';
const listeners = new Set();

function normalizeShortcutMode(value) {
  return SHORTCUT_MODES.includes(value) ? value : 'single';
}

function readStoredShortcutMode() {
  try {
    return normalizeShortcutMode(globalThis.localStorage?.getItem(SHORTCUT_STORAGE_KEY));
  } catch {
    return 'single';
  }
}

function applyShortcutMode(value) {
  const next = normalizeShortcutMode(value);
  activeMode = next;
  try {
    globalThis.localStorage?.setItem(SHORTCUT_STORAGE_KEY, next);
  } catch {
    // Izbor važi i bez pamćenja ako localStorage nije dostupan.
  }
  listeners.forEach((listener) => listener(next));
  return next;
}

function getShortcutMode() {
  return activeMode;
}

function subscribeShortcutMode(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function installShortcutPreference() {
  activeMode = readStoredShortcutMode();
}

function nextShortcutMode(mode) {
  const index = SHORTCUT_MODES.indexOf(normalizeShortcutMode(mode));
  return SHORTCUT_MODES[(index + 1) % SHORTCUT_MODES.length];
}

// Taster -> znak prečice ('1'..'9', 'm', 'k', 'n', 'g', '[' ili ']') ili null. Uz Shift se znak čita iz event.code, jer Shift na
// većini rasporeda tastature mijenja event.key (Shift+2 je '"' ili '@').
function resolveCharacterShortcut({ key, code = '', shiftKey = false }, mode = activeMode) {
  if (mode === 'off') return null;
  if (mode === 'shift') {
    if (!shiftKey) return null;
    return /^Digit([1-9])$/.exec(code)?.[1] ?? CODE_TO_CHARACTER[code] ?? null;
  }
  if (/^[1-9]$/.test(key ?? '')) return key;
  if (/^[mkng]$/i.test(key ?? '')) return key.toLowerCase();
  if (key === '[' || key === ']') return key;
  return null;
}

// Oznaka prečice za meni i opis na hover; bez prečice null.
function formatShortcut(shortcut, mode = activeMode) {
  if (!shortcut || mode === 'off') return null;
  const key = String(shortcut).toUpperCase();
  return mode === 'shift' ? { short: `⇧${key}`, full: `Shift+${key}` } : { short: key, full: key };
}

export {
  SHORTCUT_MODES,
  SHORTCUT_STORAGE_KEY,
  applyShortcutMode,
  formatShortcut,
  getShortcutMode,
  installShortcutPreference,
  nextShortcutMode,
  normalizeShortcutMode,
  resolveCharacterShortcut,
  subscribeShortcutMode
};
