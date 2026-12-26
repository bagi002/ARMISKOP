import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { buildLoadGameEntries } from '../../../frontend/src/utils/loadGameUi.js';
import {
  buildSavedGameFacts, buildScenarioFacts, findScenarioForGame, resolveEntryRole, resolveScenarioActions, resolveScenarioStatus
} from '../../../frontend/src/utils/libraryUi.js';

// REQ-SW-960: biblioteka partija i katalog scenarija u rasporedu lista–pregled.

const src = (path) => new URL(`../../../frontend/src/${path}`, import.meta.url).pathname;
const read = (path) => readFileSync(src(path), 'utf8');
const h = React.createElement;
const NOW = Date.parse('2026-12-19T12:00:00Z');

const SIMULATIONS = [
  { id: 4, name: 'Balkan 1950', mode: 'single_player', turnNumber: 12, currentMonth: 3, currentYear: 1951, startYear: 1950, stateCount: 6, mapName: 'Balkan 1950', lastPlayedAt: '2026-12-19 11:30:00', players: [{ id: 1, name: 'Ana', stateCount: 1 }] },
  { id: 7, name: 'Jadranska kriza', mode: 'multiplayer', turnNumber: 3, currentMonth: 1, startYear: 1990, stateCount: 4, mapName: 'Obrisana mapa', lastPlayedAt: '2026-12-19 10:00:00', players: [{ id: 2, name: 'Ana', stateCount: 2 }, { id: 3, name: 'Marko', stateCount: 2 }] },
  { id: 9, name: 'Stara GM', mode: 'gm', turnNumber: 44, currentMonth: 7, currentYear: 1968, startYear: 1965, stateCount: 9, mapName: 'balkan-1950', lastPlayedAt: '2026-12-01 10:00:00', players: [] },
  { id: 11, name: 'LAN', mode: 'gm_multiplayer', turnNumber: 2, currentMonth: 7, startYear: 298, stateCount: 6, mapName: null, lastPlayedAt: '2026-11-01 10:00:00', players: [{ id: 12, name: 'Ceca', stateCount: 1 }] }
];
const CATALOG = [
  { id: 'moja-3', name: 'Moja', source: 'custom', stateCount: 4, territoryCount: 4, totalKm2: 180000, recommendedPlayers: { min: 2, max: 4 }, startProblem: 'Država „D“ nema nijedan grad.' },
  { id: 'balkan-1950', name: 'Balkan 1950', source: 'builtin', stateCount: 14, territoryCount: 19, totalKm2: 620000, recommendedPlayers: { min: 1, max: 6 }, suggestedStartYear: 1950 },
  { id: 'balkan-1997', name: 'Balkan 1997', source: 'builtin', stateCount: 12, territoryCount: 12, totalKm2: 600000, comingSoon: true }
];

const entries = (seats = {}) => buildLoadGameEntries(SIMULATIONS, { readSeat: (id) => seats[id] ?? null, now: NOW });

test('SP, MP i GM partije na jednom spisku: "Nastavi" ili "Uđi u partiju" i uloga na ovom računaru', () => {
  const list = entries({ 7: 3 });
  assert.deepEqual(list.map((entry) => entry.mode.key), ['single_player', 'multiplayer', 'gm', 'gm_multiplayer']);
  assert.deepEqual(list.map((entry) => entry.actionLabel), ['Nastavi', 'Nastavi kao Marko', 'Uđi u partiju', 'Uđi u partiju']);
  assert.deepEqual(list.map((entry) => entry.to), ['/simulations/4', '/simulations/7', '/simulations/9', '/simulations/11']);
  assert.deepEqual(list.map(resolveEntryRole), [null, 'Marko', 'Game master · sve države', 'Igrača biraš pri ulasku']);
  assert.equal(resolveEntryRole(entries()[1]), 'Igrača biraš pri ulasku');
  assert.deepEqual(buildSavedGameFacts(list[0]).map((fact) => [fact.label, fact.value]),
    [['Potez', 12], ['Datum', 'Mart 1951'], ['Države', 6], ['Posljednje igranje', 'Prije 30 min']]);
});

test('karta partije je karta scenarija iz kataloga po imenu ili id-u; bez pogotka pregled je neutralan', () => {
  const list = entries();
  assert.equal(findScenarioForGame(list[0], CATALOG)?.id, 'balkan-1950');
  assert.equal(findScenarioForGame(list[2], CATALOG)?.id, 'balkan-1950');
  assert.equal(findScenarioForGame(list[1], CATALOG), null);
  assert.equal(findScenarioForGame(list[3], CATALOG), null);
  assert.equal(findScenarioForGame(list[0], null), null);
});

test('scenarij: spreman, u pripremi ili ne može u partiju, sa razlogom i neaktivnim "Pokreni"', () => {
  const [custom, ready, soon] = CATALOG;
  assert.deepEqual(resolveScenarioStatus(ready), { kind: 'ready', canStart: true, label: '', reason: '' });
  assert.equal(resolveScenarioActions(ready).startPath, '/simulations/new?map=balkan-1950');
  assert.equal(resolveScenarioActions(ready).newGameLabel, 'Pokreni');
  assert.equal(resolveScenarioStatus(soon).kind, 'soon');
  assert.match(resolveScenarioStatus(soon).reason, /u pripremi/);
  assert.equal(resolveScenarioActions(soon).startPath, null);
  assert.equal(resolveScenarioActions(soon).canEdit, false);
  assert.equal(resolveScenarioStatus(custom).kind, 'blocked');
  assert.equal(resolveScenarioActions(custom).startPath, null);
  assert.equal(resolveScenarioActions(custom).editPath, '/maps/moja-3/edit');
  assert.equal(resolveScenarioActions(custom).canDelete, true);
  assert.deepEqual(buildScenarioFacts(ready).map((fact) => fact.label), ['Države', 'Teritorije', 'Igrači', 'Početak', 'Veličina']);
  assert.deepEqual(buildScenarioFacts(custom).map((fact) => fact.label), ['Države', 'Igrači', 'Početak', 'Veličina']);
});

test('pregled partije: glavni panel sa kartom ili neutralnim pregledom, oznakom moda i odvojenim brisanjem', () => {
  const { default: SavedGameDetail } = loadFrontendModule(src('components/home/SavedGameDetail.jsx'));
  const list = entries({ 7: 3 });
  const sp = renderInRouter(h(SavedGameDetail, { entry: list[0], catalog: CATALOG, onDelete() {} }));
  assert.match(sp, /class="map-preview is-loading"/, 'karta scenarija se traži samo za izabranu partiju');
  assert.match(sp, /Početna karta scenarija „Balkan 1950“/);
  assert.match(sp, /href="\/simulations\/4"[^>]*>Nastavi/);
  assert.match(sp, /Obriši partiju/);
  const mp = renderInRouter(h(SavedGameDetail, { entry: list[1], catalog: CATALOG, onDelete() {} }));
  assert.match(mp, /mm-library-neutral/);
  assert.match(mp, /Nastavi kao Marko/);
  assert.match(mp, /aria-label="Igrači"/);
  const gm = renderInRouter(h(SavedGameDetail, { entry: list[2], catalog: CATALOG, onDelete() {} }));
  assert.match(gm, />GM</);
  assert.match(gm, /Razvoj GM modova je pauziran/);
  assert.match(gm, /Uđi u partiju/);
});

test('pregled scenarija: "Pokreni" vodi u čarobnjak, nedostupan scenarij ima razlog, editor ostaje dostupan', () => {
  const { default: ScenarioDetail } = loadFrontendModule(src('components/home/ScenarioDetail.jsx'));
  const ready = renderInRouter(h(ScenarioDetail, { map: CATALOG[1], onDuplicate() {}, onDelete() {} }));
  assert.match(ready, /href="\/simulations\/new\?map=balkan-1950"[^>]*>Pokreni/);
  assert.match(ready, /href="\/maps\/balkan-1950\/edit"[^>]*>Uredi kao novu/);
  const soon = renderInRouter(h(ScenarioDetail, { map: CATALOG[2], onDuplicate() {}, onDelete() {} }));
  assert.match(soon, /<button[^>]*disabled=""[^>]*>Pokreni/);
  assert.match(soon, /role="status"/);
  assert.match(soon, /mm-library-ribbon">Uskoro/);
  const blocked = renderInRouter(h(ScenarioDetail, { map: CATALOG[0], onDuplicate() {}, onDelete() {} }));
  assert.match(blocked, /Ne može u partiju\./);
  assert.match(blocked, /Obriši mapu/);
});

test('spisak: Enter i dvoklik otvaraju, izbor je označen; ekrani koriste ViewState i zajednički raspored', () => {
  const { default: LibraryList } = loadFrontendModule(src('components/home/LibraryList.jsx'));
  const items = [{ key: 'a', name: 'A' }, { key: 'b', name: 'B' }];
  const html = renderInRouter(h(LibraryList, { items, selectedIndex: 1, onSelect() {}, onActivate() {}, label: 'Spisak', renderItem: (item) => item.name }));
  assert.equal((html.match(/aria-current="true"/g) ?? []).length, 1);
  assert.match(html, /is-selected" aria-current="true">B/);
  for (const file of ['components/home/LoadGameScreen.jsx', 'components/home/MapsScreen.jsx']) {
    const source = read(file);
    assert.match(source, /<ViewState /, file);
    assert.match(source, /LibraryLayout/, file);
    assert.match(source, /useMenuKeyboard\(items, \{ onActivate, onBack, isPaused: Boolean\(pendingDelete\) \}\)/, file);
    assert.match(source, /ConfirmDialog/, file);
  }
  assert.match(read('components/home/LibraryList.jsx'), /event\.key !== 'Enter'/);
  assert.match(read('components/home/LibraryPreview.jsx'), /useSettledValue\(mapId, PREVIEW_DELAY_MS\)/);
  assert.match(read('components/home/LibraryLayout.jsx'), /GamePanel as="aside" main/);
});

test('stil biblioteke: boje samo kroz tokene, cifre tabularne i stil uvezen u global.css', () => {
  const css = read('styles/main-menu-library.css');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  for (const block of css.match(/[^}]*--ui-font-mono[^}]*}/g) ?? []) assert.match(block, /tabular-nums/);
  assert.match(read('styles/global.css'), /@import '\.\/main-menu-library\.css';/);
  assert.doesNotMatch(read('styles/main-menu-maps.css'), /mm-load-/);
  assert.match(read('components/maps/MapPreview.jsx'), /Pregled karte nije dostupan/);
});
