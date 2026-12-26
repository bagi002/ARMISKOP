import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildStateSlot, orderActiveFirst, readActiveState, resolveActiveState, storeActiveState
} from '../../../frontend/src/utils/activeStateUi.js';
import { buildRailGroups, isEndTurnKey, resolveActiveNavKey, summarizeHud } from '../../../frontend/src/utils/gameShellUi.js';
import { buildReadinessRows, resolveTurnControl } from '../../../frontend/src/utils/turnControlUi.js';
import { resolveNavHref } from '../../../frontend/src/utils/simulationNavigation.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-953 (Issue #474): jedan okvir partije za SP i MP, sa kontrolom poteza na stalnom mjestu u HUD-u.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const load = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC))).default;
const source = (name) => readFileSync(new URL(name, SRC), 'utf8');
const render = (type, props, location) => renderInRouter(React.createElement(type, props), location);

test('SP: Završi potez, obrada i ponovni pokušaj poslije neuspjelog obračuna', () => {
  const idle = resolveTurnControl({ autoSeat: true, total: 1 });
  assert.deepEqual([idle.action, idle.label, idle.isBusy, idle.summary], ['end', 'Završi potez', false, null]);
  const running = resolveTurnControl({ autoSeat: true, isBusy: true, total: 1 });
  assert.deepEqual([running.startsTurn, running.isBusy, running.busyLabel], [true, true, 'Obrada poteza…']);
  // Server je zapamtio spremnost, a obracun je pao: dugme ostaje upotrebljivo i opet pokrece potez.
  const retry = resolveTurnControl({ autoSeat: true, isReady: true, readyCount: 1, total: 1 });
  assert.deepEqual([retry.action, retry.isBusy], ['end', false]);
  assert.equal(resolveTurnControl({ autoSeat: true, isReady: true, isBusy: true, total: 1 }).startsTurn, true);
  const published = resolveTurnControl({ autoSeat: true, isBusy: true, isTurnLoading: true });
  assert.deepEqual([published.isProcessing, published.busyLabel], [false, 'Učitavanje poteza…']);
});

test('MP: spremnost, povlačenje i obrada su različita stanja, a broj spremnih je zaseban', () => {
  const waiting = resolveTurnControl({ readyCount: 1, total: 4 });
  assert.deepEqual([waiting.action, waiting.label, waiting.summary], ['ready', 'Spreman za potez', 'Spremni 1 od 4']);
  const ready = resolveTurnControl({ isReady: true, readyCount: 2, total: 4 });
  assert.deepEqual([ready.action, ready.label, ready.summary], ['withdraw', 'Povuci spremnost', 'Spremni 2 od 4']);
  const sending = resolveTurnControl({ isBusy: true, readyCount: 1, total: 4 });
  assert.deepEqual([sending.startsTurn, sending.isProcessing, sending.busyLabel], [false, false, 'Šaljem…']);
  const last = resolveTurnControl({ isBusy: true, readyCount: 3, total: 4 });
  assert.deepEqual([last.startsTurn, last.busyLabel], [true, 'Obrada poteza…']);
  const others = resolveTurnControl({ isReady: true, isProcessing: true, readyCount: 4, total: 4 });
  assert.deepEqual([others.startsTurn, others.isBusy, others.busyLabel], [false, true, 'Obrada poteza…']);
  // Bez ucitanog statusa se ne zna ko je spreman, pa se obrada ne najavljuje.
  assert.deepEqual([resolveTurnControl({ isBusy: true }).startsTurn, resolveTurnControl({}).summary], [false, null]);
});

test('igrač bez države dobija poruku umjesto radnje, a MP bez potvrde servera i dalje može biti spreman', () => {
  assert.deepEqual(resolveTurnControl({ autoSeat: true, hasState: false, total: 1 }).note, 'Nemaš državu za potez');
  const observer = resolveTurnControl({ hasState: false, isReady: true, readyCount: 1, total: 2 });
  assert.deepEqual([observer.action, observer.note], ['none', 'Posmatraš partiju']);
  assert.equal(resolveTurnControl({ hasState: false, total: 2 }).action, 'ready');
});

test('spisak spremnosti ima tekst uz boju i označava mene', () => {
  const rows = buildReadinessRows([{ id: 1, name: 'Ana', ready: true }, { id: 2, name: 'Marko', color: '#abc', ready: false }], 1);
  assert.deepEqual(rows.map((row) => [row.name, row.status, row.isMe]), [['Ana', 'Spreman', true], ['Marko', 'Još igra', false]]);
  assert.deepEqual(buildReadinessRows(undefined, 1), []);
});

const OWNED = [{ id: 5, name: 'Jugoslavija' }, { id: 7, name: 'Srbija' }];

test('izabrana država dolazi iz vlasništva: otvorena stranica, pa zapamćeni izbor, pa prva', () => {
  const pick = (pathname, storedId = null, ownedStates = OWNED) => resolveActiveState({ pathname, storedId, ownedStates })?.id ?? null;
  assert.equal(pick('/simulations/1'), 5);
  assert.equal(pick('/simulations/1/map', 7), 7);
  assert.equal(pick('/simulations/1/states/7', 5), 7);
  assert.equal(pick('/simulations/1/states/9', 7), 7, 'tuđa država ne mijenja izbor');
  assert.equal(pick('/simulations/1', 9), 5, 'izgubljena država se ne vraća');
  assert.equal(pick('/simulations/1', 7, []), null);
  const ordered = orderActiveFirst(OWNED, OWNED[1]);
  assert.deepEqual(ordered.map((state) => state.id), [7, 5]);
  assert.equal(resolveNavHref(1, { routeKind: 'ownedState' }, { ownedStates: ordered }), '/simulations/1/states/7');
  assert.deepEqual(orderActiveFirst(undefined, null), []);
});

test('izbor države se pamti po partiji i radi bez localStorage', () => {
  const previous = globalThis.localStorage;
  const data = new Map();
  globalThis.localStorage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  try {
    storeActiveState(3, 7);
    assert.deepEqual([readActiveState(3), readActiveState(4)], [7, null]);
    globalThis.localStorage = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    storeActiveState(3, 5);
    assert.equal(readActiveState(3), null);
  } finally {
    globalThis.localStorage = previous;
  }
});

const STATES = [{ id: 5, startingBudgetEur: 100 }, { id: 7, startingBudgetEur: 40 }, { id: 9, name: 'Tuđa', startingBudgetEur: 999 }];
const SEAT = { usesSeats: true, player: { id: 1, name: 'Ana', color: '#123456' }, ownedStates: OWNED, ownsState: (id) => id === 5 || id === 7 };

test('budžet je izabrane države, a nepoznato vlasništvo ili igrač bez države ne vide tuđe iznose', () => {
  const simulation = { name: 'Balkan', mode: 'multiplayer', states: STATES };
  assert.equal(summarizeHud(simulation, { ...SEAT, activeStateId: 7 }).budget, 40);
  assert.equal(summarizeHud(simulation, SEAT).budget, 140);
  assert.equal(summarizeHud(simulation, { isLoading: true }).budget, null);
  assert.equal(summarizeHud(simulation, { usesSeats: true, ownsState: () => false }).budget, null);
});

test('polje države: poruke, jedna država kao link i izbor samo među svojim', () => {
  const slot = (multiplayer, activeState) => buildStateSlot({ simulationId: 1, multiplayer, activeState, states: STATES });
  assert.equal(slot({ isLoading: true }).value, 'Učitavanje…');
  assert.equal(slot({ usesSeats: false }).value, 'Sve države');
  assert.equal(slot({ usesSeats: true, player: null }).value, 'Izaberi igrača');
  assert.equal(slot({ usesSeats: true, player: null, autoSeat: true }).value, 'Preuzimanje države…');
  assert.equal(slot({ ...SEAT, ownedStates: [] }, null).value, 'Bez države');
  const one = slot({ ...SEAT, autoSeat: true, ownedStates: [OWNED[0]] }, OWNED[0]);
  assert.deepEqual([one.kind, one.label, one.to], ['link', 'Moja država', '/simulations/1/states/5']);
  const many = slot(SEAT, OWNED[1]);
  assert.deepEqual([many.kind, many.label, many.value], ['choice', 'Ana', 'Srbija']);
  assert.deepEqual(many.options.map((option) => [option.id, option.isActive]), [[5, false], [7, true]]);
  const html = render(load('components/shell/HudStateSlot.jsx'), { slot: many });
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-current="true"[^>]*href="\/simulations\/1\/states\/7"|href="\/simulations\/1\/states\/7"[^>]*aria-current="true"/);
  assert.doesNotMatch(html, /Tuđa|999/);
});

test('detalj moje države i vojske označava moje stavke samo u play meniju', () => {
  const play = { navProfile: 'play', ownsState: (id) => Number(id) === 5, ownsArmy: (id) => Number(id) === 8 };
  assert.equal(resolveActiveNavKey('/simulations/1/states/5', '', play), 'my-state');
  assert.equal(resolveActiveNavKey('/simulations/1/states/9', '', play), 'states');
  assert.equal(resolveActiveNavKey('/simulations/1/armies/8', '', play), 'my-armies');
  assert.equal(resolveActiveNavKey('/simulations/1/states/5', '', { ...play, navProfile: 'full' }), 'states');
});

test('prva grupa play menija ima direktne ulaze, a svaka stavka se javlja jednom', () => {
  const groups = buildRailGroups('play');
  assert.deepEqual(groups[0].items.map((item) => item.label), ['Središte', 'Mapa', 'Moja država', 'Moji gradovi', 'Moje vojske', 'Ratovi i bitke']);
  const keys = groups.flatMap((group) => group.items.map((item) => item.key));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(buildRailGroups('full')[0].key, 'overview');
});

test('sklopljena traka zadržava nazive i ciljeve tutorijala', () => {
  const html = render(load('components/shell/CommandRail.jsx'), { simulationId: 1, navProfile: 'play', ownedStates: OWNED, activeKey: 'wars', isCollapsed: true });
  assert.match(html, /data-tour="command-rail"/);
  assert.match(html, /data-tour="rail-pause"/);
  assert.match(html, /aria-current="page"[^>]*data-tour="nav-wars"|data-tour="nav-wars"[^>]*aria-current="page"/);
  assert.match(html, /gs-rail-label">Moje vojske</);
  assert.match(html, /aria-expanded="false"/);
});

// Podrazumijevani kontekst bez provajdera je GM partija.
test('GM zadržava svoj potez u istom HUD-u', () => {
  const html = render(load('components/shell/GameHud.jsx'), {
    simulationId: 1, summary: summarizeHud({ name: 'Stara', mode: 'gm', states: STATES }), stateSlot: buildStateSlot({ simulationId: 1 })
  });
  for (const target of ['hud', 'dispatch', 'pause', 'end-turn']) assert.equal(html.split(`data-tour="${target}"`).length, 2, target);
  assert.match(html, /Sljedeći potez/);
  assert.ok(html.indexOf('data-tour="pause"') < html.indexOf('data-tour="end-turn"'));
});

test('kontrola poteza postoji samo u HUD-u, a zadržan Enter ne završava još jedan potez', () => {
  assert.doesNotMatch(source('components/headquarters/StateHeading.jsx'), /TurnControl/);
  assert.equal(source('components/shell/GameHud.jsx').split('<TurnControl').length, 2);
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'MAIN', isRepeat: true }), false);
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'MAIN' }), true);
  const shell = source('components/shell/GameShell.jsx');
  assert.match(shell, /Preskoči na sadržaj/);
  assert.match(shell, /id="gs-content"[^>]*tabIndex=\{-1\}/);
});
