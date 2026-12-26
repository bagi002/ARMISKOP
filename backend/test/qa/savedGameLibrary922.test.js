import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

// Biblioteka partija: moja država, kasa i sadašnja karta (REQ-SW-1460, Issue #922).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { listSimulations } = await import('../../src/repositories/simulationListRepository.js');
const { buildLoadGameEntry } = load('utils/loadGameUi.js');
const { buildSavedGameFacts, buildSavedGameMap, resolveEntryRole } = load('utils/libraryUi.js');
const { shortStateName, suggestGameName } = load('utils/newGameName.js');
const { applyWizardPatch } = load('utils/newGameWizardState.js');
const SavedGameDetail = load('components/home/SavedGameDetail.jsx').default;

const game = (extra = {}) => ({ id: 922, name: 'Partija', mode: 'single_player', turnNumber: 28, currentMonth: 1, currentYear: 1952, startYear: 1945, stateCount: 3, mapName: null, lastPlayedAt: '2026-12-19 11:30:00', players: [{ id: 5, name: 'Igrač 1', stateCount: 1, states: [{ id: 1, name: 'FNR Jugoslavija', treasury: 2603483 }] }], ...extra });
const factsOf = (entry) => Object.fromEntries(buildSavedGameFacts(entry).map((fact) => [fact.label, fact.value]));
// Kopno 3 × 3 polja: prva kolona je država 1, ostalo država 2; država 3 je članica države 1 bez teritorije.
const landCells = [6, 7, 8, 11, 12, 13, 16, 17, 18];
const owners = [1, 2, 2, 1, 2, 2, 1, 2, 2];
const record = { map: { cols: 5, rows: 5, landCells, officials: owners, holders: owners, cellKm2: 100, water: null }, states: [{ id: 1, name: 'FNR Jugoslavija', color: '#aa3333', confederationId: null }, { id: 2, name: 'Grčka', color: '#3333aa', confederationId: null }], battles: [], cities: [], fog: { visibleCells: [6] } };

test('spisak sa servera nosi države igrača i kasu, a 50 partija stiže bez čekanja', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const player = await run("INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, 'Igrač 1', '#aa3333', 0);", [simulationId]);
  await run('UPDATE simulation_states SET player_id = ?, starting_budget = 1234567 WHERE id = ?;', [player.lastID, severId]);
  for (let index = 0; index < 49; index += 1) {
    const { lastID } = await run("INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('Stara', 1950, 1950, 1, 0, 'single_player');");
    await run("INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, 'Igrač 1', '#aa3333', 0);", [lastID]);
  }
  const startedAt = performance.now();
  const list = await listSimulations();
  assert.ok(performance.now() - startedAt < 1000);
  assert.equal(list.length, 50);
  const mine = list.find((entry) => entry.id === simulationId);
  assert.deepEqual(mine.players[0].states, [{ id: severId, name: 'Sever', treasury: 1234567 }]);
  assert.equal(mine.players[0].stateCount, 1);
  assert.deepEqual(list.find((entry) => entry.name === 'Stara').players[0].states, []);
});

test('činjenice: moja država i kasa, bez „Igrač Igrač 1“, a stara partija je uredna', () => {
  const entry = buildLoadGameEntry(game(), { seatPlayerId: 5 });
  const facts = factsOf(entry);
  assert.equal(facts['Moja država'], 'FNR Jugoslavija');
  assert.equal(facts.Kasa, '2.603.483 EUR');
  assert.equal(facts.Datum, 'Januar 1952');
  assert.equal(entry.actionLabel, 'Nastavi');
  assert.equal(resolveEntryRole(entry), null);
  const network = buildLoadGameEntry(game({ mode: 'multiplayer' }), { seatPlayerId: 5 });
  assert.equal(factsOf(network).Uloga, 'Igrač 1');
  assert.equal(factsOf(network)['Moja država'], 'FNR Jugoslavija');
  assert.equal(factsOf(buildLoadGameEntry(game({ mode: 'multiplayer' })))['Moja država'], undefined, 'bez sjedišta se ne zna ko igra');
  for (const old of [game({ players: [] }), game({ players: undefined }), game({ players: [{ id: 5, name: 'Igrač 1', stateCount: 0 }], lastPlayedAt: null, createdAt: null })]) {
    const oldFacts = factsOf(buildLoadGameEntry(old));
    assert.equal(oldFacts['Moja država'], undefined);
    assert.equal(oldFacts.Kasa, undefined);
    assert.doesNotMatch(JSON.stringify(oldFacts), /undefined|NaN|Igrač Igrač/);
  }
});

test('karta pokazuje cijelo sadašnje vlasništvo i ističe moju državu sa članicama', () => {
  const map = buildSavedGameMap(record, 1);
  assert.deepEqual(map.regions.map((region) => [region.key, region.isMine]).sort(), [['1', true], ['2', false]]);
  assert.equal(map.fog, null);
  assert.equal(buildSavedGameMap(record).regions.some((region) => region.isMine), false, 'GM nema svoju državu');
  assert.equal(buildSavedGameMap({ map: null, states: [] }, 1), null);
});

test('sadašnja karta se traži samo za izabranu partiju, a bez nje ostaje početni prikaz', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = () => React.act(async () => t.mock.timers.tick(500));
  const answer = holdFetch();
  const entry = buildLoadGameEntry(game());
  const view = await mount(React.createElement(SavedGameDetail, { entry, catalog: [], desk: true, onDelete() {} }));
  assert.match(view.container.textContent, /Učitavanje sadašnje karte/);
  await settle();
  await answer('GET', '/simulations/922/map', { data: record });
  assert.match(view.container.textContent, /Sadašnja karta · Januar 1952/);
  assert.equal(view.container.querySelectorAll('.so-minimap-mine').length, 1);
  await view.unmount();

  const old = await mount(React.createElement(SavedGameDetail, { entry: { ...entry, id: 923 }, catalog: [], desk: true, onDelete() {} }));
  await settle();
  await answer('GET', '/simulations/923/map', { data: { map: null, states: [] } });
  assert.match(old.container.textContent, /Ova partija nema kartu za prikaz/);
  await old.unmount();
});

test('predlog imena je država i godina i prati izbor dok igrač ne upiše svoje', () => {
  assert.deepEqual(['FNR Jugoslavija', 'NR Bosna i Hercegovina', 'Kraljevina Grčka', 'SAD', 'Republika Srpska', 'Madžarska'].map(shortStateName),
    ['Jugoslavija', 'Bosna i Hercegovina', 'Grčka', 'SAD', 'Republika Srpska', 'Madžarska']);
  const template = { name: 'Balkanika', states: [{ name: 'FNR Jugoslavija', territoryKm2: 1 }, { name: 'Kraljevina Grčka', territoryKm2: 1 }] };
  let wizard = { mode: 'single_player', template, control: { s0: 0, s1: 'ai' }, startYear: '1945' };
  wizard.name = suggestGameName(wizard);
  assert.equal(wizard.name, 'Jugoslavija 1945');
  wizard = applyWizardPatch(wizard, { control: { s0: 'ai', s1: 0 } });
  assert.equal(wizard.name, 'Grčka 1945');
  wizard = applyWizardPatch(wizard, { startYear: '1950' });
  assert.equal(wizard.name, 'Grčka 1950');
  wizard = applyWizardPatch(applyWizardPatch(wizard, { name: 'Moja partija' }), { startYear: '1960' });
  assert.equal(wizard.name, 'Moja partija');
  assert.equal(suggestGameName({ ...wizard, mode: 'multiplayer' }), 'Balkanika');
});
