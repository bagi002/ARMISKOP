import { installSoundVolume, playSound, unlockSound } from './gameSound.js';
import { SIMULATION_CHANGED_EVENT } from './simulationChangeEvents.js';

// Kad se koji zvuk čuje (REQ-SW-1413). Jedno mjesto: glavno dugme, potvrđena radnja servera i nova stavka spiska.
// Svaki zvuk prati nešto što već piše na ekranu, pa isključen zvuk ne krije nijednu informaciju.
const PRIMARY_SELECTOR = '.ui-button.variant-primary';
const PATH_START = '/api/simulations/\\d+/';
const SIGNATURES = [
  'negotiations/\\d+/sign', 'proposals/\\d+/accept', 'tenders/\\d+/award', 'contracts/\\d+/annex',
  'diplomacy/(?:offers|unifications)/\\d+/accept', 'wars/\\d+/peace-agreements', 'wars/\\d+/peace-negotiations/\\d+/accept',
  '(?:.*/)?invest', 'cities/\\d+/factories'
].map((path) => new RegExp(`${PATH_START}${path}/?(?:\\?|$)`));
const WAR = new RegExp(`${PATH_START}wars/?(?:\\?|$)`);

// Odgovor 202 je predlog koji čeka drugog igrača: ništa još nije potpisano ni objavljeno.
function resolveActionSound({ method, url, status } = {}) {
  if (String(method ?? '').toUpperCase() !== 'POST' || status === 202 || !url) return null;
  if (WAR.test(url)) return 'war';
  return SIGNATURES.some((pattern) => pattern.test(url)) ? 'signature' : null;
}

// Prvo očitavanje spiska nije novost; više novih stavki daje jedan zvuk, a rat ima prednost.
function resolveArrivalSound(previous, groups) {
  if (!previous) return null;
  const fresh = groups.flatMap((group) => group.items.filter((item) => !previous.has(item.key)));
  if (fresh.some((item) => item.source === 'war')) return 'war';
  return fresh.some((item) => !item.info) ? 'dispatch' : null;
}

function onClick(event) {
  const button = event.target?.closest?.(PRIMARY_SELECTOR);
  if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true') playSound('click');
}

function installGameSound(target = globalThis) {
  installSoundVolume();
  const unlock = () => { unlockSound(); };
  target.addEventListener('pointerdown', unlock, true);
  target.addEventListener('keydown', unlock, true);
  target.addEventListener('click', onClick, true);
  target.addEventListener(SIMULATION_CHANGED_EVENT, (event) => {
    const sound = resolveActionSound(event.detail);
    if (sound) playSound(sound);
  });
}

export { installGameSound, resolveActionSound, resolveArrivalSound };
