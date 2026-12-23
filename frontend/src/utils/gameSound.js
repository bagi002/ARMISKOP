// Zvuk igre (REQ-SW-1413, Issue #900): playSound(name) kroz Web Audio. Pregledač dozvoljava zvuk tek poslije prvog klika ili
// tastera, pa se tada pravi AudioContext i učitavaju datoteke. Greška zvuka nikad ne zaustavlja igru.
const VOLUME_STORAGE_KEY = 'armiskop.sound';
const DEFAULT_VOLUME = 50;
const VOLUME_STEP = 10;
const SOUND_FILES = Object.freeze({
  click: '/sounds/click.mp3', signature: '/sounds/signature.mp3', dispatch: '/sounds/dispatch.mp3', turn: '/sounds/turn.mp3', war: '/sounds/war.mp3'
});
// Isti zvuk najviše jednom u 80 ms. Rat koji sam objavio stiže i kao nova stavka spiska, pa bubanj ima duži razmak.
const MIN_GAP_MS = Object.freeze({ war: 8000 });
const DEFAULT_GAP_MS = 80;
const PLAYS_IN_BACKGROUND = new Set(['turn']);

const listeners = new Set();
const buffers = new Map();
const lastPlayed = new Map();
let volume = DEFAULT_VOLUME;
let context = null;
let output = null;

function normalizeVolume(value) {
  if (value === null || value === undefined || String(value).trim() === '') return DEFAULT_VOLUME;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 100) return DEFAULT_VOLUME;
  return Math.round(number / VOLUME_STEP) * VOLUME_STEP;
}

function readStoredVolume() {
  try {
    return normalizeVolume(globalThis.localStorage?.getItem(VOLUME_STORAGE_KEY));
  } catch {
    return DEFAULT_VOLUME;
  }
}

// Uho jačinu čuje približno po kvadratu, pa je 50 zaista „upola“ tiše.
const toGain = (value) => (value / 100) ** 2;

async function loadSound(name) {
  try {
    const response = await globalThis.fetch(SOUND_FILES[name]);
    if (response.ok) buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  } catch {
    // Taj zvuk izostaje; ostali i igra rade dalje.
  }
}

// Prva radnja igrača (klik ili taster). Dok je zvuk isključen ništa se ne pravi i ne učitava.
function unlockSound() {
  if (volume === 0) return Promise.resolve();
  if (context) return context.state === 'suspended' ? Promise.resolve(context.resume()).catch(() => {}) : Promise.resolve();
  const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContextClass) return Promise.resolve();
  try {
    context = new AudioContextClass();
    output = context.createGain();
    output.gain.value = toGain(volume);
    output.connect(context.destination);
  } catch {
    context = null;
    return Promise.resolve();
  }
  return Promise.all(Object.keys(SOUND_FILES).map(loadSound)).then(() => {});
}

function playSound(name) {
  const buffer = buffers.get(name);
  if (volume === 0 || !context || !buffer) return false;
  if (globalThis.document?.hidden && !PLAYS_IN_BACKGROUND.has(name)) return false;
  const now = Date.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < (MIN_GAP_MS[name] ?? DEFAULT_GAP_MS)) return false;
  try {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    source.start();
    lastPlayed.set(name, now);
    return true;
  } catch {
    return false;
  }
}

function getSoundVolume() {
  return volume;
}

// Promjena jačine odmah pusti klik kao probu.
function applySoundVolume(value) {
  volume = normalizeVolume(value);
  try {
    globalThis.localStorage?.setItem(VOLUME_STORAGE_KEY, String(volume));
  } catch {
    // Izbor važi i bez pamćenja ako localStorage nije dostupan.
  }
  if (output) output.gain.value = toGain(volume);
  listeners.forEach((listener) => listener(volume));
  unlockSound().then(() => playSound('click'));
  return volume;
}

function subscribeSoundVolume(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function installSoundVolume() {
  volume = readStoredVolume();
}

export {
  DEFAULT_VOLUME, SOUND_FILES, VOLUME_STEP, VOLUME_STORAGE_KEY,
  applySoundVolume, getSoundVolume, installSoundVolume, normalizeVolume, playSound, subscribeSoundVolume, unlockSound
};
