import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GAME_MODES,
  buildNewGamePath,
  isGameModeAvailable,
  resolveCreationModeFromQuery,
  resolveGameMode
} from '../../../frontend/src/utils/gameModeUi.js';
import {
  formatContinueSummary,
  pickContinueSimulation,
  readLastSimulationId,
  rememberLastSimulation
} from '../../../frontend/src/utils/continueSimulationUi.js';
import {
  MENU_SCREENS,
  buildMainMenuItems,
  firstEnabledIndex,
  moveMenuSelection
} from '../../../frontend/src/utils/mainMenuUi.js';

// REQ-SW-569: pocetna stranica sa modovima igre i nastavkom posljednje partije.

test('pocetna imenuje i opisuje sva cetiri moda igre', () => {
  assert.deepEqual(GAME_MODES.map((mode) => mode.key), ['single_player', 'multiplayer', 'gm', 'gm_multiplayer']);
  GAME_MODES.forEach((mode) => {
    assert.ok(mode.title.length > 0);
    assert.ok(mode.players.length > 0);
    assert.ok(mode.summary.length > 20);
  });
});

test('nova igra nudi SP i MP kao Beta i zadržava pauzirane GM modove (REQ-SW-579)', () => {
  const available = GAME_MODES.filter(isGameModeAvailable).map((mode) => mode.key);
  assert.deepEqual(available, ['single_player', 'multiplayer']);
  assert.deepEqual(GAME_MODES.filter((mode) => mode.isBeta).map((mode) => mode.key), ['single_player', 'multiplayer']);
});

test('stari single i nepoznat mod se citaju kao GM, a svaki od cetiri moda pod svojim imenom', () => {
  assert.equal(resolveGameMode('single').key, 'gm');
  assert.equal(resolveGameMode(undefined).key, 'gm');
  assert.equal(resolveGameMode('gm_multiplayer').title, 'GM multiplayer');
  assert.equal(resolveGameMode('multiplayer').title, 'Mrežna igra');
  assert.equal(resolveGameMode('single_player').title, 'Samostalna igra');
});

test('samo dostupan mod iz direktnog URL-a preskače izbor u čarobnjaku', () => {
  assert.equal(buildNewGamePath('single_player'), '/simulations/new?mode=single_player');
  assert.equal(resolveCreationModeFromQuery('single_player'), 'single_player');
  assert.equal(resolveCreationModeFromQuery('multiplayer'), 'multiplayer');
  for (const mode of ['gm', 'gm_multiplayer', 'single', 'nepoznat', '', null]) {
    assert.equal(resolveCreationModeFromQuery(mode), null);
  }
});

test('nastavak bira zapamćenu ili najnoviju dostupnu SP/MP partiju', () => {
  const list = [
    { id: 9, mode: 'gm' }, { id: 4, mode: 'single_player' },
    { id: 2, mode: 'multiplayer' }, { id: 1, mode: 'gm_multiplayer' }
  ];
  assert.equal(pickContinueSimulation(list, 2).id, 2);
  assert.equal(pickContinueSimulation(list, 9).id, 4);
  assert.equal(pickContinueSimulation(list, 77).id, 4);
  assert.equal(pickContinueSimulation(list, null).id, 4);
  assert.equal(pickContinueSimulation([list[0], list[3]], 9), null);
  assert.equal(pickContinueSimulation([], 4), null);
  assert.equal(pickContinueSimulation(undefined, 4), null);
});

test('sazetak nastavka prikazuje potez, datum i broj drzava', () => {
  const summary = formatContinueSummary({ turnNumber: 12, currentMonth: 3, currentYear: 1967, startYear: 1965, stateCount: 4 });
  assert.equal(summary, 'Potez 12 · Mart 1967 · 4 države');
  assert.match(formatContinueSummary({ turnNumber: 0, currentMonth: 1, startYear: 2026, stateCount: 5 }), /^Potez 0 · Januar 2026 · 5 država$/);
  assert.match(formatContinueSummary({ stateCount: 12, startYear: 2026 }), /12 država$/);
  assert.match(formatContinueSummary({ stateCount: 1, startYear: 2026 }), /1 država$/);
});

test('pamcenje posljednje partije radi i bez localStorage-a', () => {
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try {
    rememberLastSimulation('15', 'single_player');
    assert.equal(readLastSimulationId(), 15);
    rememberLastSimulation('abc', 'multiplayer');
    rememberLastSimulation(3, 'gm');
    rememberLastSimulation(4, 'gm_multiplayer');
    assert.equal(readLastSimulationId(), 15);
    globalThis.localStorage = { getItem: () => { throw new Error('blokirano'); }, setItem: () => { throw new Error('blokirano'); } };
    assert.equal(readLastSimulationId(), null);
    assert.doesNotThrow(() => rememberLastSimulation(3, 'multiplayer'));
  } finally {
    globalThis.localStorage = previous;
  }
});

test('glavni meni nudi Nastavi samo kada postoji partija', () => {
  const withoutGame = buildMainMenuItems(null).map((item) => item.key);
  assert.deepEqual(withoutGame, ['new', 'load', 'maps', 'editor', 'settings']);
  const items = buildMainMenuItems({ id: 7, name: 'Balkan 65', turnNumber: 3, currentMonth: 2, startYear: 1965, stateCount: 3 });
  assert.equal(items[0].key, 'continue');
  assert.equal(items[0].to, '/simulations/7');
  assert.match(items[0].detail, /^Balkan 65 · Potez 3 · Februar 1965 · 3 države$/);
  assert.equal(items.find((item) => item.key === 'new').screen, MENU_SCREENS.NEW_GAME);
  assert.equal(items.find((item) => item.key === 'editor').to, '/maps/new');
  assert.equal(items.find((item) => item.key === 'editor').disabled, undefined);
});

test('strelice kruze kroz meni i preskacu neaktivne stavke', () => {
  const items = [{ key: 'a' }, { key: 'b', disabled: true }, { key: 'c' }];
  assert.equal(firstEnabledIndex(items), 0);
  assert.equal(firstEnabledIndex([{ disabled: true }, {}]), 1);
  assert.equal(moveMenuSelection(items, 0, 1), 2);
  assert.equal(moveMenuSelection(items, 2, 1), 0);
  assert.equal(moveMenuSelection(items, 0, -1), 2);
  assert.equal(moveMenuSelection([{ disabled: true }], 0, 1), 0);
  assert.equal(moveMenuSelection([], 0, 1), 0);
});
