import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { all, createEconomySimulation, stateIdByName } from '../helpers/economyTestHarness.js';
import { DEFENSE_TABS, resolveDefenseView } from '../../../frontend/src/utils/defenseDeskUi.js';
import { marketArmyReturn, marketReturnLabel } from '../../../frontend/src/utils/marketArmyContext.js';

// REQ-SW-1411 (Issue #888): Pregled Odbrane na jednom ekranu.
const { buildDefenseShortage, buildDefenseTreasury, buildRecentDecisions, defenseOrderLink, resolveMainOrder } = loadFrontendModule(
  fileURLToPath(new URL('../../../frontend/src/utils/defenseOverviewUi.js', import.meta.url)));
const { getStateArmyShortagesRecord } = await import('../../src/services/military/armyShortageService.js');
const { createSimulationArmyRecord } = await import('../../src/services/simulationArmyService.js');
const { createSimulationArmyGroupRecord } = await import('../../src/services/simulationArmyStructureService.js');
const row = (value, missing, fromReserve, arriving) => ({
  value, label: value, missing, unitCount: 1, fromReserve: Math.min(missing, fromReserve), arriving, toBuy: Math.max(0, missing - fromReserve - arriving)
});

test('stare adrese otvaraju Pregled sa pravim detaljem, a kartice su samo radne', () => {
  const view = (value, options) => resolveDefenseView(new URLSearchParams(value ? { defenseView: value } : {}), options);
  assert.deepEqual(DEFENSE_TABS.map(({ key }) => key), ['overview', 'mandate', 'budgets', 'abroad']);
  for (const detail of ['spending', 'report', 'history']) assert.deepEqual(view(detail), { tab: 'overview', detail });
  assert.deepEqual(view('mandate'), { tab: 'mandate', detail: null });
  assert.deepEqual(view('abroad'), { tab: 'overview', detail: null }, 'Izvan države samo kad postoji');
  assert.deepEqual(view('abroad', { hasAbroad: true }), { tab: 'abroad', detail: null });
  assert.deepEqual(view(null), { tab: 'overview', detail: null });
});

test('manjak je zbir po vojskama, Rezerva jedne ne pokriva drugu, a dugme naručuje za jednu vojsku', () => {
  const rows = buildDefenseShortage({ armies: [
    { armyId: 5, name: 'JNA', stateId: 2, rows: [row('pvo', 40, 8, 0), row('aircraft', 6, 9, 0)] },
    { armyId: 6, name: 'TO', stateId: 2, rows: [row('pvo', 4, 0, 1)] }
  ] });
  assert.deepEqual(rows.map(({ key, missing, toBuy }) => [key, missing, toBuy]), [['pvo', 44, 35], ['aircraft', 6, 0]]);
  assert.equal(rows[0].cover, 'iz Rezerve 8 · stiže 1');
  assert.deepEqual(rows[0].armies.map(({ name, toBuy }) => [name, toBuy]), [['JNA', 32], ['TO', 3]]);
  const main = resolveMainOrder(rows);
  assert.deepEqual([main.text, main.name, main.category], ['32 PVO', 'JNA', 'pvo']);
  assert.equal(resolveMainOrder(rows.slice(1)), null, 'pokriveno se ne naručuje');

  const from = '/simulations/1/states/2?tab=defense';
  const link = new URL(defenseOrderLink(1, main, main.category, from), 'https://example.invalid').searchParams;
  assert.deepEqual([link.get('army'), link.get('category'), link.get('state')], ['5', 'pvo', '2']);
  assert.equal(marketArmyReturn(link, 1), from);
  assert.equal(marketReturnLabel(from), 'Nazad u Odbranu');
  assert.equal(marketArmyReturn(new URLSearchParams({ from: '/simulations/1/states/2?tab=economy' }), 1), null);
  assert.equal(marketArmyReturn(new URLSearchParams({ from: '/simulations/3/states/2?tab=defense' }), 1), null);
});

test('kasa pokazuje priliv, samo vojne obaveze i stanje poslije obračuna', () => {
  const treasury = buildDefenseTreasury({
    budgets: { expectedIncome: 1000, categories: [{ key: 'military', balance: 100, share: 30, mandatory: 500 }] },
    obligations: { items: [{ key: 'army_upkeep', amount: 375 }, { key: 'soldier_salary', amount: 125 }, { key: 'un_tax', amount: 90 }] }
  });
  assert.deepEqual([treasury.income, treasury.after], [300, -100]);
  assert.deepEqual(treasury.costs.map(({ label, share }) => [label, share]), [['Održavanje naoružanja', 75], ['Plate vojnika', 25]]);
  assert.equal(buildDefenseTreasury(null), null);
});

test('posljednje odluke su pet najnovijih i znaju svoju smjernicu', () => {
  const changes = [1, 2, 3, 4, 5, 6].map((id) => ({ id, turnNumber: id, optionKey: 'defense.generals', changes: [], actor: 'player' }));
  const decisions = [{ id: 9, post: 'defense', turn: 7, resolvedTurn: 7, optionKey: 'defense.armyBudgets', status: 'confirmed', summary: 'Izdvajanje' },
    { id: 10, post: 'education', resolvedTurn: 8, status: 'confirmed', summary: 'Tuđa' }];
  const entries = buildRecentDecisions({ changes }, { recentDecisions: decisions }, 'defense');
  assert.deepEqual(entries.map(({ turn }) => turn), [7, 6, 5, 4, 3]);
  assert.equal(entries[0].optionKey, 'defense.armyBudgets');
});

test('server računa manjak po vojsci iste države', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const game = { simulationId, north: await stateIdByName(simulationId, 'Sever'), south: await stateIdByName(simulationId, 'Jug') };
  await createSimulationArmyRecord(game.simulationId, { name: 'JNA', stateId: game.north });
  const [army] = await all('SELECT id FROM simulation_armies WHERE state_id = ?;', [game.north]);
  await createSimulationArmyGroupRecord(game.simulationId, army.id, { parentGroupId: null, type: 'unit', name: '', nameIsAuto: true, unitType: 'infantry', personnel: 100 });
  const { armies } = await getStateArmyShortagesRecord(game.simulationId, game.north);
  assert.deepEqual(armies.map(({ armyId, name }) => [armyId, name]), [[Number(army.id), 'JNA']]);
  const rifles = armies[0].rows.find(({ value }) => value === 'small_arms');
  assert.ok(rifles.missing > 0 && rifles.toBuy === rifles.missing);
  assert.deepEqual((await getStateArmyShortagesRecord(game.simulationId, game.south)).armies, []);
});
