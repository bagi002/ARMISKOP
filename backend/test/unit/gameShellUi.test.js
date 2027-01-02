import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAV_SHORTCUTS,
  buildRailGroups,
  resolveActiveNavKey,
  resolveShortcutItem,
  shouldHandleShellKey,
  summarizeHud
} from '../../../frontend/src/utils/gameShellUi.js';

// REQ-SW-572: ljuska partije (HUD, komandna traka, precice, pauza).

test('aktivna stavka komandne trake prati putanju, a detalji pripadaju svojoj listi', () => {
  assert.equal(resolveActiveNavKey('/simulations/4'), 'home');
  assert.equal(resolveActiveNavKey('/simulations/4/map'), 'map');
  assert.equal(resolveActiveNavKey('/simulations/4/armies/12'), 'armies');
  assert.equal(resolveActiveNavKey('/simulations/4/armies', '?mine=1'), 'my-armies');
  assert.equal(resolveActiveNavKey('/simulations/4/armies'), 'armies');
  assert.equal(resolveActiveNavKey('/simulations/4/wars/3/battles/9'), 'wars');
  assert.equal(resolveActiveNavKey('/simulations/4/companies/7/edit'), 'companies');
  assert.equal(resolveActiveNavKey('/simulations/4/economy'), 'cities');
  assert.equal(resolveActiveNavKey('/simulations/4/nepoznato'), null);
  assert.equal(resolveActiveNavKey('/simulations'), null);
});

test('komandna traka sadrzi sve stavke starog menija, a 1-9 su jedinstvene precice', () => {
  const items = buildRailGroups().flatMap((group) => group.items);
  assert.equal(items.length, 16);
  const keys = items.filter((item) => item.shortcut).map((item) => item.shortcut);
  assert.deepEqual([...keys].sort(), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  assert.equal(new Set(Object.values(NAV_SHORTCUTS)).size, 9);
});

test('precice vode na ekrane, M uvijek na mapu, ostali tasteri nista', () => {
  assert.equal(resolveShortcutItem('1').routeSuffix, '');
  assert.equal(resolveShortcutItem('4').key, 'armies');
  assert.equal(resolveShortcutItem('m').key, 'map');
  assert.equal(resolveShortcutItem('M').key, 'map');
  assert.equal(resolveShortcutItem('0'), null);
  assert.equal(resolveShortcutItem('x'), null);
});

test('precice i Esc ne rade dok se kuca, dok je otvoren modal ili uz Ctrl/Alt/Meta', () => {
  assert.equal(shouldHandleShellKey({ isEditable: false, hasOpenDialog: false, hasModifier: false }), true);
  assert.equal(shouldHandleShellKey({ isEditable: true, hasOpenDialog: false, hasModifier: false }), false);
  assert.equal(shouldHandleShellKey({ isEditable: false, hasOpenDialog: true, hasModifier: false }), false);
  assert.equal(shouldHandleShellKey({ isEditable: false, hasOpenDialog: false, hasModifier: true }), false);
});

test('HUD: GM sabira budzet svih drzava bez UN-a, igrac samo svoje', () => {
  const simulation = {
    name: 'Balkan', mode: 'gm', turnNumber: 12, currentMonth: 3, currentYear: 1967, startYear: 1965,
    states: [
      { id: 1, startingBudgetEur: 100 },
      { id: 2, startingBudgetEur: 50 },
      { id: 3, startingBudgetEur: 999, isUnEntity: true }
    ]
  };
  const gm = summarizeHud(simulation);
  assert.deepEqual(
    { turn: gm.turnNumber, date: gm.dateLabel, budget: gm.budget, label: gm.budgetLabel, states: gm.stateCount },
    { turn: 12, date: 'Mart 1967', budget: 150, label: 'Ukupan budžet', states: 2 }
  );
  const mine = summarizeHud({ ...simulation, mode: 'gm_multiplayer' }, { usesSeats: true, ownsState: (id) => id === 2 });
  assert.equal(mine.budget, 50);
  assert.equal(mine.budgetLabel, 'Budžet');
  assert.equal(summarizeHud(null), null);
});

// REQ-SW-598: meni po modu igre.
test('profil menija: GM i GM-MP pun meni, SP i MP suzen bez administracije svijeta', async () => {
  const { PLAY_HIDDEN_NAV_KEYS, resolveNavProfile } = await import('../../../frontend/src/utils/simulationNavigation.js');
  assert.equal(resolveNavProfile('gm'), 'full');
  assert.equal(resolveNavProfile('gm_multiplayer'), 'full');
  assert.equal(resolveNavProfile('single_player'), 'play');
  assert.equal(resolveNavProfile('multiplayer'), 'play');
  assert.equal(resolveNavProfile(undefined), 'full');
  const play = buildRailGroups('play');
  const keys = play.flatMap((group) => group.items.map((item) => item.key));
  assert.deepEqual(keys, [
    'home', 'map', 'my-state', 'my-cities', 'my-armies', 'wars',
    'chronicle', 'statistics', 'states', 'cities', 'development-companies', 'universities', 'engineers',
    'armies', 'market', 'diplomacy', 'un'
  ]);
  assert.ok(PLAY_HIDDEN_NAV_KEYS.every((key) => !keys.includes(key)));
  assert.ok(!keys.includes('factories'));
  assert.ok(!keys.includes('companies'));
  assert.equal(play.find((group) => group.key === 'economy').label, 'Države');
  const shortcuts = play.flatMap((group) => group.items).filter((item) => item.shortcut).map((item) => item.shortcut);
  assert.equal(shortcuts.length, 9, 'sve precice 1-9 postoje i u suzenom meniju');
  assert.equal(buildRailGroups('full').flatMap((group) => group.items).length, 16);
});

test('skrivena stranica u SP/MP i dalje ima aktivni kljuc i putanju', () => {
  assert.equal(resolveActiveNavKey('/simulations/4/companies'), 'companies');
});

// REQ-SW-599 + REQ-SW-600 + REQ-SW-615 + REQ-SW-632: Moja/Moje precice + liste (i tudje).
test('play meni: Moja drzava, Moji gradovi, Univerziteti, Inzenjeri i Moje vojske', async () => {
  const { resolveNavHref, SIMULATION_NAV_GROUPS, buildNavGroups } = await import('../../../frontend/src/utils/simulationNavigation.js');
  assert.equal(SIMULATION_NAV_GROUPS[0].items[0].label, 'Središte');
  const play = Object.fromEntries(buildNavGroups('play').flatMap((group) => group.items.map((item) => [item.key, item])));
  assert.equal(play.home.label, 'Središte');
  assert.equal(play['my-state'].label, 'Moja država');
  assert.equal(play['my-state'].routeKind, 'ownedState');
  assert.equal(play['my-cities'].label, 'Moji gradovi');
  assert.equal(play['my-cities'].routeSuffix, '/cities?mine=1');
  assert.equal(play.states.label, 'Države');
  assert.equal(play.cities.routeSuffix, '/cities');
  assert.equal(play.universities.label, 'Univerziteti');
  assert.equal(play.engineers.label, 'Inženjeri');
  assert.equal(play['my-armies'].label, 'Moje vojske');
  assert.equal(play['my-armies'].routeSuffix, '/armies?mine=1');
  assert.equal(play.armies.label, 'Vojske');
  assert.equal(resolveNavHref(9, play['my-state'], { ownedStates: [{ id: 42, name: 'Alfa' }] }), '/simulations/9/states/42');
  assert.equal(resolveNavHref(9, play['my-cities']), '/simulations/9/cities?mine=1');
  assert.equal(resolveNavHref(9, play.cities), '/simulations/9/cities');
  assert.equal(resolveNavHref(9, play['my-armies']), '/simulations/9/armies?mine=1');
  const full = Object.fromEntries(buildNavGroups('full').flatMap((group) => group.items.map((item) => [item.key, item])));
  assert.equal(full.states.label, 'Države');
  assert.equal(full.armies.routeSuffix, '/armies');
  assert.equal(full['my-state'], undefined);
  assert.equal(full['my-cities'], undefined);
});

test('aktivni kljuc menija: mine=1 na gradovima je Moji gradovi', async () => {
  const { resolveActiveNavKey } = await import('../../../frontend/src/utils/gameShellUi.js');
  assert.equal(resolveActiveNavKey('/simulations/3/cities', '?mine=1'), 'my-cities');
  assert.equal(resolveActiveNavKey('/simulations/3/cities', ''), 'cities');
  assert.equal(resolveActiveNavKey('/simulations/3/armies', '?mine=1'), 'my-armies');
});
