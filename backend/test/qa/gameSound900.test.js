import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1413 (Issue #900): zvuk počinje tek poslije radnje igrača, ne gomila se i nikad ne zaustavlja igru.
const file = (path) => new URL(`../../../frontend/${path}`, import.meta.url);
let copies = 0;
const loadSound = () => import(`${file('src/utils/gameSound.js').href}?copy=${copies++}`);

function fakeAudio(t, { fails = [] } = {}) {
  const started = [];
  const saved = { fetch: globalThis.fetch, storage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), now: Date.now };
  const memory = new Map();
  let now = 1000;
  Date.now = () => now;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) } });
  globalThis.fetch = async (url) => {
    if (fails.some((name) => url.includes(name))) throw new Error('nema datoteke');
    return { ok: true, arrayBuffer: async () => url };
  };
  globalThis.AudioContext = class {
    state = 'running';
    destination = {};
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    async decodeAudioData(url) { return url; }
    createBufferSource() { return { connect() {}, start() { started.push(/(\w+)\.mp3/.exec(this.buffer)[1]); } }; }
  };
  t.after(() => {
    globalThis.fetch = saved.fetch;
    Date.now = saved.now;
    delete globalThis.AudioContext;
    if (saved.storage) Object.defineProperty(globalThis, 'localStorage', saved.storage);
    else delete globalThis.localStorage;
  });
  return { started, memory, wait: (ms) => { now += ms; } };
}

test('zvuk ne kreće prije prve radnje igrača i ne gomila se', async (t) => {
  const audio = fakeAudio(t);
  const sound = await loadSound();
  assert.equal(sound.playSound('click'), false, 'prije radnje je tišina');
  await sound.unlockSound();
  assert.equal(sound.playSound('click'), true);
  assert.equal(sound.playSound('click'), false, 'isti zvuk najviše jednom u 80 ms');
  assert.equal(sound.playSound('dispatch'), true, 'drugi zvuk nije blokiran');
  audio.wait(81);
  assert.equal(sound.playSound('click'), true);
  assert.equal(sound.playSound('nepoznat'), false);
  assert.deepEqual(audio.started, ['click', 'dispatch', 'click']);
});

test('datoteka koja ne stigne utiša samo svoj zvuk', async (t) => {
  fakeAudio(t, { fails: ['war'] });
  const sound = await loadSound();
  await sound.unlockSound();
  assert.equal(sound.playSound('war'), false);
  assert.equal(sound.playSound('turn'), true);
  delete globalThis.AudioContext;
  const silent = await loadSound();
  await silent.unlockSound();
  assert.equal(silent.playSound('click'), false, 'pregledač bez Web Audio radi bez zvuka');
});

test('jačina: 50 na početku, pamti se, isključen ostaje isključen, oštećen zapis se vraća na 50', async (t) => {
  const audio = fakeAudio(t);
  const sound = await loadSound();
  assert.equal(sound.getSoundVolume(), 50);
  assert.deepEqual(['abc', '', null, '-5', '500', 'NaN'].map(sound.normalizeVolume), [50, 50, 50, 50, 50, 50]);
  assert.deepEqual(['0', '34', 100].map(sound.normalizeVolume), [0, 30, 100]);
  sound.applySoundVolume(80);
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  assert.deepEqual(audio.started, ['click'], 'promjena pusti klik kao probu');
  sound.applySoundVolume(0);
  const again = await loadSound();
  again.installSoundVolume();
  assert.equal(again.getSoundVolume(), 0);
  await again.unlockSound();
  assert.equal(again.playSound('click'), false);
});

test('u pozadini se čuje samo novi potez', async (t) => {
  fakeAudio(t);
  const sound = await loadSound();
  await sound.unlockSound();
  const saved = globalThis.document;
  globalThis.document = { hidden: true };
  t.after(() => { globalThis.document = saved; });
  assert.deepEqual([sound.playSound('click'), sound.playSound('dispatch'), sound.playSound('turn')], [false, false, true]);
});

test('potpis i objava rata prate potvrđenu radnju, a predlog drugom igraču ćuti', async () => {
  const { resolveActionSound, resolveArrivalSound } = await import(file('src/utils/gameSoundTriggers.js').href);
  const post = (path, status = 200) => resolveActionSound({ method: 'post', url: `http://localhost:3001/api/simulations/4/${path}`, status });
  for (const path of ['negotiations/3/sign', 'proposals/3/accept', 'tenders/2/award', 'contracts/8/annex', 'diplomacy/offers/3/accept',
    'diplomacy/unifications/1/accept', 'wars/2/peace-agreements', 'wars/2/peace-negotiations/5/accept', 'cities/3/factories',
    'cities/3/factories/8/invest', 'states/1/factories/invest', 'cities/2/universities/4/invest']) assert.equal(post(path), 'signature', path);
  assert.equal(post('wars', 201), 'war');
  for (const path of ['wars/preview', 'negotiations', 'negotiations/3/counter', 'un/resolutions/3/votes', 'contracts/8/cancel', 'armies']) assert.equal(post(path), null, path);
  assert.equal(post('wars/2/peace-agreements', 202), null);
  assert.equal(resolveActionSound({ method: 'DELETE', url: '/api/simulations/4/wars' }), null);
  assert.equal(resolveActionSound(undefined), null);

  const groups = [{ key: 'now', items: [{ key: 'a' }, { key: 'b' }] }];
  assert.equal(resolveArrivalSound(null, groups), null, 'prvo očitavanje nije novost');
  assert.equal(resolveArrivalSound(new Set(['a']), groups), 'dispatch');
  assert.equal(resolveArrivalSound(new Set(['a', 'b', 'c']), groups), null);
  assert.equal(resolveArrivalSound(new Set(['a']), [...groups, { key: 'wars', items: [{ key: 'war:1', source: 'war', info: true }] }]), 'war');
});

test('datoteke idu uz igru: pet zvukova, ispod 300 kB, sa zapisanom licencom', async () => {
  const { SOUND_FILES } = await loadSound();
  const folder = file('public/sounds/');
  const audio = readdirSync(folder).filter((name) => name.endsWith('.mp3'));
  assert.deepEqual(audio.map((name) => `/sounds/${name}`).sort(), Object.values(SOUND_FILES).sort());
  assert.ok(audio.reduce((sum, name) => sum + statSync(new URL(name, folder)).size, 0) < 300 * 1024);
  const license = readFileSync(new URL('LICENSE.md', folder), 'utf8');
  assert.match(license, /CC0/);
  for (const name of audio) assert.ok(license.includes(name), name);
});

test('Podešavanja: klizač mijenja jačinu, strelice gore i dolje biraju stavku, Enter isključuje', async (t) => {
  const Settings = loadFrontendModule(fileURLToPath(file('src/components/home/SettingsScreen.jsx'))).default;
  const view = await mount(React.createElement(Settings, { onBack: () => assert.fail('nije tražen povratak') }));
  t.after(() => view.unmount());
  const range = () => view.container.querySelector('input');
  assert.equal(range().getAttribute('aria-valuetext'), '50 od 100');
  for (let step = 0; step < 4; step += 1) await press('ArrowDown');
  assert.equal(document.activeElement.getAttribute('data-menu-key'), 'sound');
  await press('Enter');
  assert.match(view.container.textContent, /Zvuk: Isključen/);
  await press('Enter');
  assert.match(view.container.textContent, /Zvuk: 50/);
  await press('ArrowDown');
  assert.equal(document.activeElement.getAttribute('data-menu-key'), 'music');
});
