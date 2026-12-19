import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLoadGameEntries, formatLastPlayed, isDeleteKey, sortByLastPlayed } from '../../frontend/src/utils/loadGameUi.js';
import {
  buildDispatchFeed,
  buildHeadquartersTiles,
  buildOpenItems,
  buildOwnedStateRows,
  buildTopRankings,
  countOpenItems,
  readCommandSummary
} from '../../frontend/src/utils/headquartersUi.js';
import { dismissGuide, isGuideDismissed, resolveModeGuide } from '../../frontend/src/utils/modeGuideUi.js';
import { isHeadquartersPath } from '../../frontend/src/utils/gameShellUi.js';
import { MENU_SCREENS, buildMainMenuItems } from '../../frontend/src/utils/mainMenuUi.js';

// Lista partija "Ucitaj partiju" i Stab (REQ-SW-584).
const NOW = Date.parse('2026-11-21T12:00:00Z');

const SIMULATIONS = [
  { id: 1, name: 'Stara GM', mode: 'gm', turnNumber: 4, currentMonth: 1, currentYear: 1966, startYear: 1965, stateCount: 3, lastPlayedAt: '2026-11-20 12:00:00', players: [] },
  { id: 2, name: 'SP Balkan', mode: 'single_player', turnNumber: 0, currentMonth: 1, startYear: 1960, stateCount: 8, mapName: 'Balkan 1950', lastPlayedAt: '2026-11-21 11:30:00', players: [{ id: 9, name: 'Ana', stateCount: 1 }] },
  { id: 3, name: 'LAN', mode: 'gm_multiplayer', turnNumber: 2, currentMonth: 7, startYear: 298, stateCount: 6, mapName: 'Westeros', lastPlayedAt: '2026-11-21 08:00:00', players: [{ id: 11, name: 'Boris', stateCount: 2 }, { id: 12, name: 'Ceca', stateCount: 1 }] },
  { id: 4, name: 'MP', mode: 'multiplayer', turnNumber: 1, currentMonth: 4, startYear: 1970, stateCount: 4, lastPlayedAt: '2026-11-01 08:00:00', players: [] }
];

test('lista partija: najskorije igrana prva, sva cetiri moda i "Nastavi kao" za zapamceno sjediste', () => {
  const seats = { 2: 9, 3: 12, 1: 5 };
  const entries = buildLoadGameEntries(SIMULATIONS, { readSeat: (id) => seats[id] ?? null, now: NOW });
  assert.deepEqual(entries.map((entry) => entry.id), [2, 3, 1, 4]);
  assert.deepEqual(entries.map((entry) => entry.mode.key), ['single_player', 'gm_multiplayer', 'gm', 'multiplayer']);
  assert.equal(new Set(entries.map((entry) => entry.mode.tone)).size, 4, 'svaki mod ima svoju boju');
  assert.equal(entries[0].actionLabel, 'Nastavi kao Ana');
  assert.equal(entries[0].to, '/simulations/2');
  assert.equal(entries[0].mapLabel, 'Balkan 1950');
  assert.equal(entries[1].continueAs.name, 'Ceca');
  // GM nema sjedista, pa zapamceni broj ne pravi "Nastavi kao".
  assert.equal(entries[2].actionLabel, 'Ucitaj');
  assert.equal(entries[2].mapLabel, 'Sopstvena mapa');
  assert.equal(entries[3].actionLabel, 'Ucitaj');
  assert.equal(entries[1].dateLabel, 'Jul 298');
});

test('vrijeme posljednjeg poteza i tipka Delete', () => {
  assert.equal(formatLastPlayed('2026-11-21 11:59:40', NOW), 'Upravo');
  assert.equal(formatLastPlayed('2026-11-21 11:30:00', NOW), 'Prije 30 min');
  assert.equal(formatLastPlayed('2026-11-21 08:00:00', NOW), 'Prije 4 h');
  assert.equal(formatLastPlayed('2026-11-20 12:00:00', NOW), 'Prije 1 dan');
  assert.equal(formatLastPlayed(null, NOW), 'Nepoznato');
  assert.deepEqual(sortByLastPlayed([{ id: 1, createdAt: '2026-01-01 00:00:00' }, { id: 2, lastPlayedAt: '2026-02-01 00:00:00' }]).map((entry) => entry.id), [2, 1]);
  assert.equal(isDeleteKey({ key: 'Delete', targetTag: 'A' }), true);
  assert.equal(isDeleteKey({ key: 'Delete', targetTag: 'INPUT' }), false);
  assert.equal(isDeleteKey({ key: 'Delete', targetTag: 'A', hasOpenDialog: true }), false);
  assert.equal(isDeleteKey({ key: 'Backspace', targetTag: 'A' }), false);
});

test('glavni meni: "Ucitaj partiju" je ekran menija, ne stara stranica', () => {
  const load = buildMainMenuItems(null).find((item) => item.key === 'load');
  assert.equal(load.screen, MENU_SCREENS.LOAD);
  assert.equal(load.to, undefined);
});

const STATES = [
  { id: 1, name: 'Alfa', startingBudgetEur: 1000, territoryKm2: 100, points: 50, turnIncome: 10, knowledgeIndex: 3 },
  { id: 2, name: 'Konf', isConfederation: true, startingBudgetEur: 500, territoryKm2: 300, points: 90, turnIncome: 5 },
  { id: 3, name: 'Clan A', confederationId: 2, startingBudgetEur: 200, territoryKm2: 200, points: 40, turnIncome: 2 },
  { id: 4, name: 'Clan B', confederationId: 2, startingBudgetEur: 100, territoryKm2: 100, points: 30, turnIncome: 1 },
  { id: 99, name: 'UN', isUnEntity: true, startingBudgetEur: 9999, territoryKm2: 0, points: 0 }
];

test('plocice Staba: igrac vidi svoje drzave bez dupliranja clanica konfederacije, GM cijeli svijet', () => {
  const mine = Object.fromEntries(buildHeadquartersTiles(STATES, { ownedIds: [2, 3, 4], warCount: 2 }).map((tile) => [tile.key, tile]));
  assert.equal(mine.budget.label, 'Moj budzet');
  assert.match(mine.budget.value, /^800/);
  assert.match(mine.territory.value, /^300/);
  assert.equal(mine.army.value, '90');
  assert.equal(mine.wars.value, '2');
  assert.equal(mine.wars.tone, 'red');
  const world = Object.fromEntries(buildHeadquartersTiles(STATES).map((tile) => [tile.key, tile]));
  assert.equal(world.budget.label, 'Ukupan budzet');
  assert.equal(world.states.value, '4', 'UN se ne broji');
  assert.match(world.territory.value, /^400/);
});

test('Moja drzava: otvorene stavke sa brojem i odredistem, drzave igraca sa linkom', () => {
  const summary = { counts: { pendingDecisions: 2, proposalsAwaiting: 1, incomingOffers: 3, peaceOffers: 1 }, wars: [] };
  const items = buildOpenItems(summary, 7);
  assert.deepEqual(items.map((item) => [item.key, item.count]), [['decisions', 2], ['proposals', 1], ['offers', 3], ['peace', 1]]);
  assert.equal(items[3].to, '/simulations/7/wars?tab=peace');
  assert.equal(items[0].action, 'dispatch');
  assert.equal(items[1].action, 'inbox');
  // REQ-SW-661: dolazne ponude otvaraju dosije na Sredistu, ne stranicu Diplomatije.
  assert.equal(items[2].action, 'inbound-mail');
  assert.equal(countOpenItems(summary), 7);
  assert.equal(countOpenItems(null), 0);
  const rows = buildOwnedStateRows(STATES, [1], 7);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].to, '/simulations/7/states/1');
});

test('depese posljednjeg poteza i top liste', () => {
  const edition = { lead: { key: 'l', category: 'war', title: 'Rat!' }, stories: [{ key: 's', category: 'economy', title: 'Rast' }], briefs: [{ key: 'b', title: 'Kratko' }] };
  assert.deepEqual(buildDispatchFeed(edition).map((entry) => entry.title), ['Rat!', 'Rast', 'Kratko']);
  assert.equal(buildDispatchFeed(edition, 1).length, 1);
  assert.deepEqual(buildDispatchFeed(null), []);
  assert.deepEqual(buildDispatchFeed({ lead: null, stories: [], briefs: [] }), []);
  const rankings = Object.fromEntries(buildTopRankings(STATES).map((ranking) => [ranking.key, ranking]));
  assert.deepEqual(rankings.budget.rows.map((row) => row.name), ['Alfa', 'Konf', 'Clan A']);
  assert.equal(rankings.knowledge.rows.length, 3);
});

test('objasnjenje po modu: GM ga nema, SP i MP objasnjavaju potez, bitke, predloge i ostale drzave; zatvara se jednom', () => {
  assert.equal(resolveModeGuide('gm'), null);
  const keys = (mode) => resolveModeGuide(mode).items.map((item) => item.key);
  assert.deepEqual(keys('single_player'), ['end-turn', 'battles', 'other-states', 'proposals']);
  assert.deepEqual(keys('multiplayer'), ['ready', 'battles', 'proposals', 'other-states']);
  assert.deepEqual(keys('gm_multiplayer'), ['ready', 'battles', 'proposals']);
  assert.doesNotMatch(resolveModeGuide('single_player').items.map((item) => item.text).join(' '), /\bAI\b/);
  assert.doesNotMatch(resolveModeGuide('multiplayer').items.map((item) => item.text).join(' '), /\bAI\b/);
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
  try {
    assert.equal(isGuideDismissed('single_player'), false);
    dismissGuide('single_player');
    assert.equal(isGuideDismissed('single_player'), true);
    assert.equal(isGuideDismissed('multiplayer'), false);
  } finally {
    globalThis.localStorage = previous;
  }
});

test('Stab je jedino mjesto za potez: HUD ga skriva samo na pocetnoj partije', () => {
  assert.equal(isHeadquartersPath('/simulations/5'), true);
  assert.equal(isHeadquartersPath('/simulations/5/'), true);
  assert.equal(isHeadquartersPath('/simulations/5/map'), false);
  assert.equal(isHeadquartersPath('/simulations'), false);
});


test('sazetak otvorenih stavki razlikuje prvi ulazak, prazan rezultat, gresku i ponovno ucitavanje', () => {
  const scope = '14:3';
  const summary = { counts: {}, wars: [] };
  const loading = { summary: null, summaryError: '', summaryLoading: true };

  assert.deepEqual(readCommandSummary(null, scope, 0), loading);
  const empty = readCommandSummary({ scope, version: 0, summary, error: '' }, scope, 0);
  assert.deepEqual(empty, { summary, summaryError: '', summaryLoading: false });
  assert.equal(buildOpenItems(empty.summary, 14).some((item) => item.count > 0), false);

  const failed = { scope, version: 1, summary: null, error: 'Podaci nisu dostupni.' };
  assert.deepEqual(readCommandSummary(failed, scope, 1), {
    summary: null, summaryError: failed.error, summaryLoading: false
  });
  assert.deepEqual(readCommandSummary(failed, scope, 2), loading);
  assert.deepEqual(readCommandSummary(failed, '14:4', 1), loading);
  assert.deepEqual(readCommandSummary(failed, '15:3', 1), loading);

  const refreshed = { counts: { pendingDecisions: 1 }, wars: [] };
  const ready = readCommandSummary({ scope, version: 2, summary: refreshed, error: '' }, scope, 2);
  assert.equal(ready.summaryLoading, false);
  assert.equal(buildOpenItems(ready.summary, 14).find((item) => item.key === 'decisions').count, 1);
});

test('nepoznat broj ratova i potvrđena nula su različiti na Središtu igrača', () => {
  const warsTile = (options) => buildHeadquartersTiles(STATES, options).find((tile) => tile.key === 'wars');
  assert.equal(warsTile({ ownedIds: [2], warCount: null }).value, '—');
  assert.equal(warsTile({ ownedIds: [2], warCount: 0 }).value, '0');
  assert.equal(warsTile({}), undefined);
});
