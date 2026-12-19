// Smanjeno kretanje (REQ-SW-959): izbor iz Podešavanja važi uz sistemsko prefers-reduced-motion.
// "reduced" postavlja html[data-motion="reduced"]; pravilo u ui-tokens.css gasi animacije i prelaze u cijeloj igri.
const MOTION_STORAGE_KEY = 'armiskop.motion';
const MOTION_VALUES = ['full', 'reduced'];

let activeMotion = 'full';

function normalizeMotion(value) {
  return MOTION_VALUES.includes(value) ? value : 'full';
}

function readStoredMotion() {
  try {
    return normalizeMotion(globalThis.localStorage?.getItem(MOTION_STORAGE_KEY));
  } catch {
    return 'full';
  }
}

function applyMotionPreference(value, root = globalThis.document?.documentElement) {
  const next = normalizeMotion(value);
  activeMotion = next;
  if (root) {
    if (next === 'reduced') root.dataset.motion = 'reduced';
    else delete root.dataset.motion;
  }
  try {
    globalThis.localStorage?.setItem(MOTION_STORAGE_KEY, next);
  } catch {
    // Izbor važi i bez pamćenja ako localStorage nije dostupan.
  }
  return next;
}

function getMotionPreference() {
  return activeMotion;
}

// Važi izbor iz Podešavanja (html[data-motion]) ili sistemski izbor (REQ-SW-1192).
function isMotionReduced(root = globalThis.document?.documentElement) {
  return root?.dataset?.motion === 'reduced'
    || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function installMotionPreference() {
  applyMotionPreference(readStoredMotion());
}

export { MOTION_STORAGE_KEY, applyMotionPreference, getMotionPreference, installMotionPreference, isMotionReduced, normalizeMotion };
