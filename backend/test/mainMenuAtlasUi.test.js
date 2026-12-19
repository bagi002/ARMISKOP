import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';
import { summarizeContinueState } from '../../frontend/src/utils/continueSimulationUi.js';
import { buildMainMenuItems } from '../../frontend/src/utils/mainMenuUi.js';
import { formatGmCount, resolveMenuBriefing } from '../../frontend/src/utils/mainMenuBriefing.js';
import { buildSettingsItems } from '../../frontend/src/utils/settingsMenuUi.js';
import { applyMotionPreference, getMotionPreference, normalizeMotion } from '../../frontend/src/utils/motionPreference.js';

// REQ-SW-959: glavni meni u Atlasu, pregled posljednje partije, podešavanja i smanjeno kretanje.

const src = (path) => new URL(`../../frontend/src/${path}`, import.meta.url).pathname;
const read = (path) => readFileSync(src(path), 'utf8');
const NOW = Date.parse('2026-12-19T12:00:00Z');
const SP = { id: 4, name: 'Balkan 1950', mode: 'single_player', turnNumber: 12, currentMonth: 3, currentYear: 1951, startYear: 1950, stateCount: 6, mapName: 'Balkan', lastPlayedAt: '2026-12-19 11:30:00' };
const MP = { id: 7, name: 'Jadranska kriza', mode: 'multiplayer', turnNumber: 3, currentMonth: 1, startYear: 1990, stateCount: 4, players: [{ id: 2, name: 'Ana', stateCount: 2 }] };

test('glavne radnje su gore, a scenariji, editor i podešavanja u mirnijem redu', () => {
  const items = buildMainMenuItems(SP);
  assert.deepEqual(items.filter((item) => !item.tier).map((item) => item.label), ['Nastavi', 'Nova igra', 'Učitaj partiju']);
  assert.deepEqual(items.filter((item) => item.tier === 'secondary').map((item) => item.label), ['Scenariji', 'Editor mapa', 'Podešavanja']);
  assert.deepEqual(buildMainMenuItems(null).filter((item) => !item.tier).map((item) => item.key), ['new', 'load']);
});

test('stanje menija iz iste liste: nastavak, pauzirane GM partije i ukupno', () => {
  const gm = [{ id: 9, mode: 'gm' }, { id: 1, mode: 'gm_multiplayer' }];
  assert.deepEqual(summarizeContinueState([...gm, SP], 4), { simulation: SP, pausedCount: 2, totalCount: 3 });
  assert.deepEqual(summarizeContinueState(gm, 9), { simulation: null, pausedCount: 2, totalCount: 2 });
  assert.deepEqual(summarizeContinueState(undefined, null), { simulation: null, pausedCount: 0, totalCount: 0 });
});

test('desni panel ima jasan slijed: učitavanje, greška, prva partija, samo GM, posljednja partija', () => {
  assert.equal(resolveMenuBriefing({ isLoading: true }).kind, 'loading');
  assert.equal(resolveMenuBriefing({ isLoading: false, error: 'pad' }).kind, 'error');
  assert.equal(resolveMenuBriefing({ isLoading: false, simulation: null, totalCount: 0 }).kind, 'first');
  const paused = resolveMenuBriefing({ isLoading: false, simulation: null, pausedCount: 2, totalCount: 2 });
  assert.equal(paused.kind, 'paused');
  assert.match(paused.message, /^2 GM partije čekaju u biblioteci/);
  assert.equal(formatGmCount(1), '1 GM partija čeka');
  assert.equal(formatGmCount(12), '12 GM partija čeka');
  const ready = resolveMenuBriefing({ isLoading: false, simulation: SP, totalCount: 1 }, { now: NOW });
  assert.equal(ready.kind, 'ready');
  assert.equal(ready.entry.name, 'Balkan 1950');
  assert.equal(ready.entry.mode.title, 'Samostalna igra');
  assert.deepEqual(ready.facts.map((fact) => fact.value), [12, 'Mart 1951', 6]);
  assert.equal(ready.seatNote, null);
  assert.equal(ready.playedNote, 'igrano prije 30 min');
});

test('MP pregled kaže kao koji igrač se nastavlja ili da se igrač bira pri ulasku', () => {
  const seated = resolveMenuBriefing({ isLoading: false, simulation: MP, totalCount: 1 }, { readSeat: () => 2, now: NOW });
  assert.equal(seated.seatNote, 'Nastavljaš kao Ana');
  assert.equal(seated.playedNote, null);
  const open = resolveMenuBriefing({ isLoading: false, simulation: MP, totalCount: 1 }, { readSeat: () => null, now: NOW });
  assert.equal(open.seatNote, 'Igrača biraš pri ulasku');
});

test('podešavanja nude temu, smanjeno kretanje i prečice sa vrijednošću u natpisu', () => {
  assert.deepEqual(buildSettingsItems({ theme: 'pink', motion: 'full' }).map((item) => item.label),
    ['Tema: Roza', 'Kretanje: Puno', 'Prečice: Jednim tasterom', 'Nazad']);
  assert.equal(buildSettingsItems({ theme: 'standard', motion: 'reduced', shortcuts: 'shift' })[1].label, 'Kretanje: Smanjeno');
  assert.equal(buildSettingsItems({ theme: 'standard', motion: 'full', shortcuts: 'shift' })[2].label, 'Prečice: Uz Shift');
  assert.equal(buildSettingsItems({ theme: 'standard', motion: 'full', shortcuts: 'off' })[2].label, 'Prečice: Isključene');
});

test('smanjeno kretanje postavlja data-motion i pamti izbor i bez localStorage-a', () => {
  const root = { dataset: {} };
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try {
    assert.equal(applyMotionPreference('reduced', root), 'reduced');
    assert.equal(root.dataset.motion, 'reduced');
    assert.equal(store.get('armiskop.motion'), 'reduced');
    assert.equal(getMotionPreference(), 'reduced');
    assert.equal(applyMotionPreference('nepoznato', root), 'full');
    assert.equal(root.dataset.motion, undefined);
    globalThis.localStorage = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    assert.doesNotThrow(() => applyMotionPreference('reduced', root));
  } finally {
    globalThis.localStorage = previous;
  }
  assert.equal(normalizeMotion(undefined), 'full');
  assert.match(read('styles/ui-tokens.css'), /:root\[data-motion='reduced'\] \*/);
  assert.match(read('main.jsx'), /installMotionPreference\(\);/);
});

test('meni iscrtava sekundarni red u istom navu, a pregled pravo ime, mod i potez', () => {
  const { default: MainMenuList } = loadFrontendModule(src('components/home/MainMenuList.jsx'));
  const items = buildMainMenuItems(SP);
  const html = renderInRouter(React.createElement(MainMenuList, { items, selectedIndex: 0, onSelect() {}, onActivate() {}, label: 'Glavni meni' }));
  assert.equal((html.match(/<nav/g) ?? []).length, 1);
  assert.match(html, /class="mm-list-secondary" role="group" aria-label="Alati"/);
  assert.equal((html.match(/is-secondary/g) ?? []).length, 3);
  const { default: LastGameBriefing } = loadFrontendModule(src('components/home/LastGameBriefing.jsx'));
  const ready = renderInRouter(React.createElement(LastGameBriefing, { state: { isLoading: false, simulation: SP, totalCount: 1 }, onNewGame() {}, onOpenLibrary() {} }));
  assert.match(ready, /ui-main-panel/);
  assert.match(ready, /Balkan 1950/);
  assert.match(ready, /Samostalna igra/);
  assert.match(ready, /href="\/simulations\/4"/);
  const failed = renderInRouter(React.createElement(LastGameBriefing, { state: { isLoading: false, error: 'pad', reload() {} }, onNewGame() {}, onOpenLibrary() {} }));
  assert.match(failed, /Pokušaj ponovo/);
  assert.match(failed, /Učitaj partiju/);
});

test('pločice menija bez zasječenog ugla, a boje glavnog menija samo kroz tokene', () => {
  const screens = read('styles/main-menu-screens.css');
  assert.doesNotMatch(screens, /clip-path/);
  for (const file of ['main-menu.css', 'main-menu-home.css', 'main-menu-screens.css', 'main-menu-backdrop.css']) {
    assert.doesNotMatch(read(`styles/${file}`), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, file);
  }
  const pause = read('components/shell/PauseMenu.jsx');
  assert.match(pause, /SettingsScreen/);
  assert.match(pause, /Promijeni igrača/);
});
