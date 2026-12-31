import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
await import('../helpers/frontendFakeDom.js');
const { React, click, loadFrontendModule, mount, press } = await import('../helpers/frontendDomHarness.js');
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { buildDevelopmentChart, buildNeighborRank, largestCities, listNeighborIds } from '../../../frontend/src/utils/stateDevelopmentUi.js';
import { buildStateTrends } from '../../../frontend/src/utils/stateTrendsUi.js';

// REQ-SW-1424 (Issue #1011): grafikon „Razvoj države“ umjesto druge karte iste teritorije.
const { getStateMilestones } = await import('../../src/services/chronicle/stateMilestonesService.js');
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const Desk = load('components/state/StateOverviewDesk.jsx').default;

const point = (turnNumber, population, extra = {}) => ({ turnNumber, population, armyPoints: population / 10, knowledgeIndex: 5, unemploymentPercent: 10, gdpPerCapita: 2, ...extra });
const entry = (id, ...populations) => ({ id, series: populations.map((value, index) => point(index, value)) });
const turns = [0, 1, 2].map((turnNumber) => ({ turnNumber, year: 1950, month: 1 + turnNumber * 3 }));
const simulation = { turnNumber: 3, currentYear: 1950, currentMonth: 10 };
const cities = [{ id: 1, name: 'Mali', population: 10 }, { id: 2, name: 'Glavni', population: 900, isCapital: true }, { id: 3, name: 'Srednji', population: 200 }, { id: 4, name: 'Drugi', population: 300 }];
const record = (state = {}, extra = {}) => ({
  simulation, cities, armyPoints: 130, education: null,
  state: { id: 5, name: 'Alfa', population: 1300, employed: 9, unemployed: 1, gdpPerCapita: 3, territoryKm2: 1234, cityCount: 4, canManage: true, ...state }, ...extra
});
const statistics = { turns, states: [entry(5, 1000, 1100, 1200), entry(6, 5000, 5000, 5000), entry(7, 1, 1, 1), entry(8, 9000, 9000, 9000)] };
// Tri države u jednom redu: 5 je do 6, a 6 do 7.
const mapRecord = { map: { cols: 6, rows: 1, landCells: [0, 1, 2, 3, 4, 5], holders: [5, 5, 6, 6, 7, 7], officials: [5, 5, 6, 6, 7, 7], anchors: {} }, states: [{ id: 5 }, { id: 6 }, { id: 7 }], battles: [], cities: [] };

test('grafikon ima iste vrijednosti kao pločice, događaje na svom potezu i godine na osi', () => {
  const milestones = [{ key: 'g', turnNumber: 1, kind: 'government', title: 'Nova vlada' }, { key: 'w', turnNumber: 1, kind: 'war', title: 'Počeo je rat' }, { key: 'p', turnNumber: 2, kind: 'peace', title: 'Mir' }];
  const chart = buildDevelopmentChart({ statistics, record: record(), metricKey: 'population', milestones });
  assert.deepEqual(chart.points.map(({ turn, value }) => [turn, value]), [[0, 1000], [1, 1100], [2, 1200], [3, 1300]]);
  const tile = buildStateTrends({ statistics, record: record() }).find(({ key }) => key === 'population');
  assert.equal(chart.points.at(-1).text, tile.value);
  assert.deepEqual(chart.points[1].events.map(({ kind }) => kind), ['war', 'government']);
  assert.deepEqual(chart.tags.map(({ key, text }) => [key, text]), [[1, 'Rat +1'], [2, 'Mir']]);
  assert.deepEqual(chart.xTicks.map(({ text }) => text), ['1950']);
  assert.ok(chart.points.every(({ x, y }) => x >= 0 && x <= 100 && y >= 0 && y <= 100));
  assert.match(chart.summary, /Za 3 poteza: ▲ 300/);
});

test('natpisi ose se ne ponavljaju ni kad je promjena manja od jedinice, a ravna linija ima osu', () => {
  const slow = { turns, states: [{ id: 5, series: [point(0, 1, { gdpPerCapita: 2.1 }), point(1, 1, { gdpPerCapita: 2.3 })] }] };
  const chart = buildDevelopmentChart({ statistics: slow, record: record({ gdpPerCapita: 2.4 }), metricKey: 'gdpPerCapita' });
  assert.equal(new Set(chart.yTicks.map(({ text }) => text)).size, chart.yTicks.length);
  assert.ok(chart.yTicks.every(({ text }) => /^\d+(,\d+)? EUR$/.test(text)), `natpis ose je jedan broj sa jedinicom: ${chart.yTicks.map(({ text }) => text)}`);
  const flat = buildDevelopmentChart({ statistics: { turns, states: [entry(5, 0, 0)] }, record: record({ population: 0 }), metricKey: 'population' });
  assert.equal(flat.yTicks[0].text, '0', 'osa ne ide ispod nule');
  assert.ok(flat.yTicks.length >= 2 && flat.points.every(({ y }) => Number.isFinite(y)));
});

test('konfederacija se ne sabira dva puta, a susjedi se čitaju sa mape', () => {
  const confederation = record({ id: 50, members: [{ id: 5 }, { id: 6 }], population: 6400 });
  const withOwn = { turns, states: [...statistics.states, entry(50, 6000, 6100, 6200)] };
  assert.deepEqual(buildDevelopmentChart({ statistics: withOwn, record: confederation, metricKey: 'population' }).points.map(({ value }) => value), [6000, 6100, 6200, 6400]);
  assert.deepEqual(listNeighborIds(mapRecord, confederation.state), [7]);
  assert.deepEqual(listNeighborIds(mapRecord, { id: 5 }), [6]);
  assert.deepEqual(listNeighborIds(null, { id: 5 }), []);
  assert.deepEqual(buildNeighborRank({ statistics, state: { id: 5 }, metricKey: 'population', neighborIds: [6, 7] }), { place: 2, total: 3, label: 'Stanovnici' });
  assert.equal(buildNeighborRank({ statistics: null, state: { id: 5 }, metricKey: 'population', neighborIds: [6] }), null);
  assert.deepEqual(largestCities(cities).map(({ name }) => name), ['Glavni', 'Drugi', 'Srednji']);
});

async function openDesk(t, props) {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ data: [{ key: 'w', turnNumber: 1, kind: 'war', title: 'Počeo je rat' }] }), { status: 200 });
  const opened = [];
  const view = await mount(React.createElement(Desk, {
    queueProps: { items: [], onAction() {} }, moneyProps: { finances: {} }, standingProps: {},
    developmentProps: { simulationId: 7, record: record(), statistics, mapRecord, ...props },
    trends: buildStateTrends({ statistics: props?.statistics === null ? null : statistics, record: props?.record ?? record() }), onOpenSection: (key) => opened.push(key)
  }), { path: '/simulations/7/states/5' });
  t.after(async () => { await view.unmount(); globalThis.fetch = oldFetch; });
  return { ...view, opened };
}

test('klik na pokazatelj mijenja grafikon, a strelice čitaju potez i događaj', async (t) => {
  const { container, opened } = await openDesk(t);
  assert.match(container.textContent, /Razvoj države: Stanovnici/);
  assert.match(container.textContent, /1\.234 km²/);
  assert.match(container.textContent, /Okupirane zoneNema/);
  assert.match(container.textContent, /2\. od 2/);
  const tiles = container.querySelectorAll('.so-trend');
  await click(tiles[3]);
  assert.match(container.textContent, /Razvoj države: Vojna moć/);
  assert.equal(tiles[3].getAttribute('aria-pressed'), 'true');
  await click(container.querySelector('.ks-dev-open'));
  assert.deepEqual(opened, ['armies']);
  const plot = container.querySelector('.ks-dev-plot');
  await React.act(async () => plot.focus());
  for (const key of ['Home', 'ArrowRight']) await press(key, plot);
  assert.match(container.querySelector('.ks-dev-tip').textContent, /potez 1.*Počeo je rat/);
  assert.equal(container.querySelectorAll('tbody').at(-1).querySelectorAll('tr').length, 4, 'tabela za čitač ekrana ima sve poteze');
});

test('prvi potez kaže da trend tek stiže, a egzil zadržava ulaz u Ustanak', async (t) => {
  const { container, opened } = await openDesk(t, { statistics: null, record: record({ isExile: true, territoryKm2: 0 }) });
  assert.match(container.textContent, /Trend stiže poslije prvog poteza/);
  assert.match(container.textContent, /Država je u egzilu/);
  const uprising = container.querySelectorAll('button').find((button) => button.textContent === 'Otvori Ustanak');
  await click(uprising);
  assert.deepEqual(opened, ['uprising']);
});

test('događaji države: rat i teritorija članica jesu zajednički, tuđa vlada nije', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const north = await stateIdByName(simulationId, 'Sever');
  const south = await stateIdByName(simulationId, 'Jug');
  const add = (turn, type, payload) => run(
    "INSERT INTO simulation_chronicle_events (simulation_id, turn_number, event_key, type, category, importance, payload) VALUES (?, ?, ?, ?, 'politics', 5, ?);",
    [simulationId, turn, `${type}:${turn}:${payload.state.id}`, type, JSON.stringify(payload)]);
  await add(1, 'territory_change', { state: { id: south, name: 'Jug' }, previous: 10, value: 5, percent: -50 });
  await add(2, 'government_formed', { state: { id: south, name: 'Jug' }, premier: { name: 'Ana', level: 1, perk: 'Urbanista', perkLevel: 1, previousName: null }, cabinet: [] });
  await add(3, 'factory_built', { state: { id: north, name: 'Sever' } });
  const kinds = async (id) => (await getStateMilestones(simulationId, id)).map(({ turnNumber, kind }) => [turnNumber, kind]);
  assert.deepEqual(await kinds(south), [[1, 'territory'], [2, 'government']]);
  assert.deepEqual(await kinds(north), []);
  await run('INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);', [simulationId, north, south]);
  assert.deepEqual(await kinds(north), [[1, 'territory']]);
});
