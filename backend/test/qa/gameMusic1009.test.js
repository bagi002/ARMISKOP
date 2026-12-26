import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1429 (Issue #1009): muzika u pozadini kreće poslije prve radnje, ne prekida se i pamti jačinu.
const file = (path) => new URL(`../../../frontend/${path}`, import.meta.url);
const { MUSIC_STORAGE_KEY, createMusicPlayer, installGameMusic, normalizeMusicVolume } = await import(file('src/utils/gameMusic.js').href);
const { MUSIC_TRACKS } = await import(file('src/utils/musicTracks.js').href);
const track = (id, mood) => ({ id, title: `Numera ${id}`, author: 'Autor', file: `/music/${id}.mp3`, mood });
const TRACKS = [track('a', 'peace'), track('b', 'peace'), track('r', 'war')];

class FakeAudio {
  paused = true;
  volume = 1;
  currentTime = 0;
  duration = 100;
  handlers = {};
  constructor(url) { this.url = url; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  removeAttribute() { this.url = null; }
  load() {}
  async play() { this.paused = false; }
  pause() { this.paused = true; }
}

function setup(t, tracks = TRACKS) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const memory = new Map();
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) } });
  t.after(() => (saved ? Object.defineProperty(globalThis, 'localStorage', saved) : delete globalThis.localStorage));
  const made = [];
  const player = createMusicPlayer({ tracks, createAudio: (url) => { made.push(new FakeAudio(url)); return made.at(-1); }, fadeMs: 1000, random: () => 0 });
  return { player, made, memory, playing: () => made.filter(({ paused }) => !paused).map(({ url }) => url) };
}

test('muzika ne kreće prije prve radnje i učitava samo numeru koja se svira', (t) => {
  const { player, made, playing } = setup(t);
  player.next();
  player.setMood('war');
  player.setMood('peace');
  assert.equal(made.length, 0, 'prije radnje se ništa ne učitava');
  player.unlock();
  player.unlock();
  assert.deepEqual([made.length, playing()], [1, ['/music/a.mp3']]);
  assert.equal(made[0].volume, 0, 'počinje blagim prelazom');
  t.mock.timers.tick(1000);
  assert.ok(made[0].volume > 0 && made[0].volume < 0.2);
  assert.equal(player.getSnapshot().title, 'Numera a');
});

test('numere se smjenjuju prelazom pred kraj, a rat traži ozbiljniju', (t) => {
  const { player, made, playing } = setup(t);
  player.unlock();
  t.mock.timers.tick(1000);
  made[0].currentTime = 99.5;
  made[0].handlers.timeupdate();
  assert.deepEqual(playing(), ['/music/a.mp3', '/music/b.mp3'], 'obje sviraju dok traje prelaz');
  made[0].handlers.ended();
  assert.equal(made.length, 2, 'kraj numere koja izlazi ne preskače sljedeću');
  t.mock.timers.tick(1000);
  assert.deepEqual(playing(), ['/music/b.mp3']);
  player.setMood('war');
  t.mock.timers.tick(1000);
  assert.deepEqual(playing(), ['/music/r.mp3']);
  player.next();
  t.mock.timers.tick(1000);
  assert.deepEqual(playing(), ['/music/r.mp3'], 'jedina ratna numera se ponavlja');
});

test('prva numera je nasumična, a igra ima numere i za mir i za rat', (t) => {
  const { made } = setup(t);
  const player = createMusicPlayer({ tracks: TRACKS, createAudio: (url) => { made.push(new FakeAudio(url)); return made.at(-1); }, random: () => 0.99 });
  player.unlock();
  assert.equal(made[0].url, '/music/b.mp3');
  for (const mood of ['peace', 'war']) assert.ok(MUSIC_TRACKS.filter((entry) => entry.mood === mood).length >= 2, mood);
});

test('numera koja ne radi se preskače, a bez ispravne nastaje tišina', (t) => {
  const { player, made, playing } = setup(t);
  player.unlock();
  made[0].handlers.error();
  t.mock.timers.tick(1000);
  assert.deepEqual(playing(), ['/music/b.mp3']);
  made[1].handlers.error();
  t.mock.timers.tick(1000);
  assert.deepEqual(playing(), ['/music/r.mp3'], 'bez mirne numere svira ono što postoji');
  made[2].handlers.error();
  t.mock.timers.tick(1000);
  assert.deepEqual([playing(), player.getSnapshot().title], [[], null]);
});

test('jačina se pamti, isključena ostaje isključena, a kartica u pozadini ćuti', (t) => {
  const { player, made, memory, playing } = setup(t);
  assert.deepEqual(['abc', '', null, '-5', '500', '34', 100].map(normalizeMusicVolume), [30, 30, 30, 30, 30, 30, 100]);
  player.unlock();
  player.next();
  player.applyVolume(0);
  assert.deepEqual(playing(), [], 'isključivanje utiša i numeru koja izlazi');
  assert.equal(memory.get(MUSIC_STORAGE_KEY), '0');
  const again = createMusicPlayer({ tracks: TRACKS, createAudio: () => assert.fail('isključena muzika se ne učitava') });
  again.restoreVolume();
  again.unlock();
  assert.equal(again.getSnapshot().volume, 0);
  player.applyVolume(100);
  assert.deepEqual(playing(), ['/music/b.mp3']);
  assert.ok(made.at(-1).volume <= 0.6, 'zvukovi radnji su glasniji od muzike');
  const saved = globalThis.document;
  t.after(() => { globalThis.document = saved; });
  globalThis.document = { hidden: true };
  player.sync();
  assert.deepEqual(playing(), []);
  globalThis.document = { hidden: false };
  player.sync();
  assert.deepEqual(playing(), ['/music/b.mp3'], 'nastavlja istu numeru');
});

test('Podešavanja: klizač „Muzika“ i sljedeća numera postoje samo kad igra ima numere', async (t) => {
  const Settings = loadFrontendModule(fileURLToPath(file('src/components/home/SettingsScreen.jsx'))).default;
  const without = await mount(React.createElement(Settings, { onBack() {}, player: createMusicPlayer({ tracks: [] }) }));
  assert.doesNotMatch(without.container.textContent, /Muzika|numera/);
  await without.unmount();
  const made = [];
  const player = createMusicPlayer({ tracks: TRACKS, createAudio: (url) => { made.push(new FakeAudio(url)); return made.at(-1); }, fadeMs: 1, random: () => 0 });
  player.unlock();
  const view = await mount(React.createElement(Settings, { onBack: () => assert.fail('nije tražen povratak'), player }));
  t.after(async () => { player.applyVolume(0); await view.unmount(); });
  for (let step = 0; step < 5; step += 1) await press('ArrowDown');
  assert.equal(document.activeElement.getAttribute('data-menu-key'), 'music');
  assert.match(view.container.textContent, /Muzika: 30.*Svira: Numera a · Autor/);
  await press('Enter');
  assert.match(view.container.textContent, /Muzika: Isključena/);
  await press('Enter');
  assert.match(view.container.textContent, /Muzika: 30/);
});

test('svaka numera ima datoteku, raspoloženje, autora i zapisanu licencu', () => {
  const folder = file('public/music/');
  const license = readFileSync(new URL('LICENSE.md', folder), 'utf8');
  const audio = readdirSync(folder).filter((name) => name !== 'LICENSE.md').map((name) => `/music/${name}`);
  assert.deepEqual(MUSIC_TRACKS.map((entry) => entry.file).sort(), audio.sort());
  for (const entry of MUSIC_TRACKS) {
    assert.ok(entry.id && entry.title && entry.author && entry.license && ['peace', 'war'].includes(entry.mood), entry.file);
    assert.ok(existsSync(file(`public${entry.file}`)) && license.includes(entry.file.replace('/music/', '')), entry.file);
  }
});

test('bez numera se ne postavljaju slušaoci, a sa njima prva radnja pušta muziku', () => {
  const events = [];
  const target = { addEventListener: (name) => events.push(name), document: { addEventListener: (name) => events.push(name) } };
  installGameMusic(target, createMusicPlayer({ tracks: [] }));
  assert.deepEqual(events, []);
  installGameMusic(target, createMusicPlayer({ tracks: TRACKS }));
  assert.deepEqual(events, ['pointerdown', 'keydown', 'visibilitychange']);
});
