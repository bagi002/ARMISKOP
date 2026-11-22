import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GAME_MODES,
  buildNewGamePath,
  isGameModeAvailable,
  resolveCreationModeFromQuery,
  resolveGameMode
} from '../../frontend/src/utils/gameModeUi.js';
import {
  formatContinueSummary,
  pickContinueSimulation,
  readLastSimulationId,
  rememberLastSimulation
} from '../../frontend/src/utils/continueSimulationUi.js';
import {
  MENU_SCREENS,
  buildMainMenuItems,
  firstEnabledIndex,
  moveMenuSelection
} from '../../frontend/src/utils/mainMenuUi.js';

// REQ-SW-569: pocetna stranica sa modovima igre i nastavkom posljednje partije.

test('pocetna imenuje i opisuje sva cetiri moda igre', () => {
  assert.deepEqual(GAME_MODES.map((mode) => mode.key), ['gm', 'gm_multiplayer', 'single_player', 'multiplayer']);
  GAME_MODES.forEach((mode) => {
    assert.ok(mode.title.length > 0);
    assert.ok(mode.players.length > 0);
    assert.ok(mode.summary.length > 20);
  });
});

test('nova igra iz mape kreira sva cetiri moda; modovi sa AI drzavama su Beta (REQ-SW-579)', () => {
  const available = GAME_MODES.filter(isGameModeAvailable).map((mode) => mode.key);
  assert.deepEqual(available, ['gm', 'gm_multiplayer', 'single_player', 'multiplayer']);
  assert.deepEqual(GAME_MODES.filter((mode) => mode.isBeta).map((mode) => mode.key), ['single_player', 'multiplayer']);
});

test('stari single i nepoznat mod se citaju kao GM, a svaki od cetiri moda pod svojim imenom', () => {
  assert.equal(resolveGameMode('single').key, 'gm');
  assert.equal(resolveGameMode(undefined).key, 'gm');
  assert.equal(resolveGameMode('gm_multiplayer').title, 'GM multiplayer');
  assert.equal(resolveGameMode('multiplayer').title, 'Multiplayer');
});

test('mod sa pocetne se prenosi u wizard preko ?mode=', () => {
  assert.equal(buildNewGamePath('gm_multiplayer'), '/simulations/new?mode=gm_multiplayer');
  assert.equal(resolveCreationModeFromQuery('gm_multiplayer'), 'gm_multiplayer');
  assert.equal(resolveCreationModeFromQuery('multiplayer'), 'multiplayer');
  assert.equal(resolveCreationModeFromQuery('gm'), 'gm');
  assert.equal(resolveCreationModeFromQuery('single_player'), 'single_player');
  assert.equal(resolveCreationModeFromQuery('nepoznat'), 'gm');
  assert.equal(resolveCreationModeFromQuery(null), 'gm');
});

test('nastavak bira zapamcenu partiju, a bez nje najnoviju', () => {
  const list = [{ id: 9 }, { id: 4 }, { id: 2 }];
  assert.equal(pickContinueSimulation(list, 4).id, 4);
  assert.equal(pickContinueSimulation(list, 77).id, 9);
  assert.equal(pickContinueSimulation(list, null).id, 9);
  assert.equal(pickContinueSimulation([], 4), null);
  assert.equal(pickContinueSimulation(undefined, 4), null);
});

test('sazetak nastavka prikazuje potez, datum i broj drzava', () => {
  const summary = formatContinueSummary({ turnNumber: 12, currentMonth: 3, currentYear: 1967, startYear: 1965, stateCount: 4 });
  assert.equal(summary, 'Potez 12 · Mart 1967 · 4 drzave');
  assert.match(formatContinueSummary({ turnNumber: 0, currentMonth: 1, startYear: 2026, stateCount: 5 }), /^Potez 0 · Januar 2026 · 5 drzava$/);
  assert.match(formatContinueSummary({ stateCount: 12, startYear: 2026 }), /12 drzava$/);
  assert.match(formatContinueSummary({ stateCount: 1, startYear: 2026 }), /1 drzava$/);
});

test('pamcenje posljednje partije radi i bez localStorage-a', () => {
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try {
    rememberLastSimulation('15');
    assert.equal(readLastSimulationId(), 15);
    rememberLastSimulation('abc');
    assert.equal(readLastSimulationId(), 15);
    globalThis.localStorage = { getItem: () => { throw new Error('blokirano'); }, setItem: () => { throw new Error('blokirano'); } };
    assert.equal(readLastSimulationId(), null);
    assert.doesNotThrow(() => rememberLastSimulation(3));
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
  assert.match(items[0].detail, /^Balkan 65 · Potez 3 · Februar 1965 · 3 drzave$/);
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
