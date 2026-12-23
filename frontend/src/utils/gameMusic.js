import { MUSIC_TRACKS } from './musicTracks.js';

// Muzika u pozadini (REQ-SW-1429, Issue #1009). Jedan plejer za cijelu igru, izvan Reacta, pa promjena ekrana ne prekida numeru.
// Element <audio> pušta datoteku dok stiže i učitava samo numeru koja se svira. Greška muzike nikad ne zaustavlja igru.
const MUSIC_STORAGE_KEY = 'armiskop.music';
const DEFAULT_MUSIC_VOLUME = 30;
const VOLUME_STEP = 10;
const FADE_MS = 2500;
const FADE_TICK_MS = 50;

function normalizeMusicVolume(value) {
  if (value === null || value === undefined || String(value).trim() === '') return DEFAULT_MUSIC_VOLUME;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 100) return DEFAULT_MUSIC_VOLUME;
  return Math.round(number / VOLUME_STEP) * VOLUME_STEP;
}

// Muzika je pozadina: i na 100 je tiša od zvukova radnji, pa se oni uvijek čuju preko nje.
const toLevel = (volume) => 0.6 * (volume / 100) ** 2;

function createMusicPlayer({ tracks, createAudio = (url) => new globalThis.Audio(url), fadeMs = FADE_MS, random = Math.random } = {}) {
  const listeners = new Set();
  const failed = new Set();
  const leaving = new Set();
  let volume = DEFAULT_MUSIC_VOLUME;
  let mood = 'peace';
  let isUnlocked = false;
  let current = null;
  let snapshot = null;

  function publish() {
    snapshot = Object.freeze({ isAvailable: tracks.length > 0, volume, title: current?.track.title ?? null, author: current?.track.author ?? null });
    listeners.forEach((listener) => listener());
  }

  // Bez numere za rat (ili mir) svira se ono što postoji, da igra ne utihne.
  function playlist() {
    const usable = tracks.filter(({ id }) => !failed.has(id));
    const matching = usable.filter((track) => track.mood === mood);
    return matching.length ? matching : usable;
  }

  function fade(deck, target, onDone) {
    clearInterval(deck.timer);
    const start = deck.audio.volume;
    let elapsed = 0;
    deck.timer = setInterval(() => {
      elapsed += FADE_TICK_MS;
      const share = Math.min(1, elapsed / fadeMs);
      deck.audio.volume = start + (target - start) * share;
      if (share < 1) return;
      clearInterval(deck.timer);
      onDone?.();
    }, FADE_TICK_MS);
  }

  function release(deck) {
    clearInterval(deck.timer);
    leaving.delete(deck);
    deck.audio.pause();
    deck.audio.removeAttribute?.('src');
    deck.audio.load?.();
  }

  const canPlay = () => isUnlocked && volume > 0 && !globalThis.document?.hidden;

  function resume(deck) {
    // Pregledač može odbiti puštanje do sljedeće radnje igrača; tada numera ostaje spremna.
    Promise.resolve(deck.audio.play()).catch(() => {});
  }

  function start(track) {
    const previous = current;
    current = null;
    if (previous) {
      leaving.add(previous);
      fade(previous, 0, () => release(previous));
    }
    if (track) {
      const deck = { track, audio: createAudio(track.file), timer: null };
      current = deck;
      deck.audio.volume = 0;
      const advance = () => { if (current === deck) next(); };
      deck.audio.addEventListener('ended', advance);
      deck.audio.addEventListener('timeupdate', () => { if (deck.audio.duration - deck.audio.currentTime <= fadeMs / 1000) advance(); });
      deck.audio.addEventListener('error', () => {
        if (current !== deck) return;
        failed.add(track.id);
        next();
      });
      resume(deck);
      fade(deck, toLevel(volume));
    }
    publish();
  }

  function next() {
    if (!canPlay()) return;
    const list = playlist();
    const index = list.findIndex(({ id }) => id === current?.track.id);
    // Prva numera poslije pokretanja ili promjene raspoloženja je nasumična, da partija ne počinje uvijek isto.
    start(list[index < 0 ? Math.floor(random() * list.length) : (index + 1) % list.length] ?? null);
  }

  function sync() {
    if (!canPlay()) {
      leaving.forEach(release);
      current?.audio.pause();
    } else if (!current) next();
    else if (current.audio.paused) resume(current);
  }

  return {
    next, sync,
    getSnapshot() {
      if (!snapshot) publish();
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    unlock() {
      isUnlocked = true;
      sync();
    },
    setMood(value) {
      if (value === mood) return;
      mood = value;
      if (current && !playlist().some(({ id }) => id === current.track.id)) next();
    },
    restoreVolume() {
      try {
        volume = normalizeMusicVolume(globalThis.localStorage?.getItem(MUSIC_STORAGE_KEY));
      } catch {
        volume = DEFAULT_MUSIC_VOLUME;
      }
      publish();
    },
    applyVolume(value) {
      volume = normalizeMusicVolume(value);
      try {
        globalThis.localStorage?.setItem(MUSIC_STORAGE_KEY, String(volume));
      } catch {
        // Izbor važi i bez pamćenja ako localStorage nije dostupan.
      }
      if (current) {
        clearInterval(current.timer);
        current.audio.volume = toLevel(volume);
      }
      sync();
      publish();
      return volume;
    }
  };
}

const gameMusic = createMusicPlayer({ tracks: MUSIC_TRACKS });

function installGameMusic(target = globalThis, player = gameMusic) {
  player.restoreVolume();
  if (!player.getSnapshot().isAvailable) return;
  const unlock = () => player.unlock();
  target.addEventListener('pointerdown', unlock, true);
  target.addEventListener('keydown', unlock, true);
  target.document?.addEventListener('visibilitychange', () => player.sync());
}

export { DEFAULT_MUSIC_VOLUME, MUSIC_STORAGE_KEY, createMusicPlayer, gameMusic, installGameMusic, normalizeMusicVolume };
