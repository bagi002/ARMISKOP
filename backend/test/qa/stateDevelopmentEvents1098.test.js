import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { buildDevelopmentChart } from '../../../frontend/src/utils/stateDevelopmentUi.js';
import { buildStateTrends } from '../../../frontend/src/utils/stateTrendsUi.js';

// REQ-SW-1480 (Issue #1098): infrastruktura i važni trenuci na grafikonu „Razvoj države“.
const { getStateMilestones } = await import('../../src/services/chronicle/stateMilestonesService.js');
const { loadStateStatisticsExtras } = await import('../../src/repositories/simulationStatisticsExtrasRepository.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');

const turns = Array.from({ length: 13 }, (_, turnNumber) => ({ turnNumber, year: 1950, month: 1 }));
const series = turns.slice(0, 12).map(({ turnNumber }) => ({ turnNumber, population: 100, infrastructureAvg: 5 + turnNumber / 10 }));
const city = (infrastructure, employed, unemployed) => ({ infrastructure, employed, unemployed });
const record = { simulation: { turnNumber: 12, currentYear: 1950, currentMonth: 1 }, state: { id: 5 }, cities: [city(10, 60, 40), city(4, 200, 100)] };
const statistics = { turns, states: [{ id: 5, series }] };

test('infrastruktura je pokazatelj sa trendom, a jedna decimala pokazuje i sporu promjenu', () => {
  const tile = buildStateTrends({ statistics, record }).find(({ key }) => key === 'infrastructureAvg');
  assert.equal(tile.value, '5,5', 'prosjek je ponderisan: (10 × 100 + 4 × 300) / 400');
  assert.match(tile.hint, /▼ 0,6/);
  const chart = buildDevelopmentChart({ statistics, record, metricKey: 'infrastructureAvg' });
  assert.equal(chart.points.length, 13);
  assert.equal(chart.section, 'cities');
  assert.equal(new Set(chart.yTicks.map(({ text }) => text)).size, chart.yTicks.length);
});

test('sadašnja vrijednost je ista kao snimak poteza', async () => {
  const id = await createEconomySimulation({ s0: ['Alfagrad', 'Betagrad'], s1: ['Gamagrad'] });
  const stateId = await stateIdByName(id, 'Sever');
  await run('UPDATE simulation_cities SET infrastructure = 7 + id % 3 WHERE simulation_id = ?;', [id]);
  const extras = (await loadStateStatisticsExtras(id)).get(stateId);
  const live = buildStateTrends({ statistics: null, record: await getSimulationStateRecord(id, stateId) }).find(({ key }) => key === 'infrastructureAvg');
  assert.ok(Math.abs(live.points[0] - extras.infrastructureAvg) < 1e-6);
});

test('rat ne gubi natpis zbog čestih promjena vlade', () => {
  const long = Array.from({ length: 40 }, (_, turnNumber) => ({ turnNumber, population: 100 + turnNumber }));
  const milestones = [
    ...long.map(({ turnNumber }) => ({ key: `g${turnNumber}`, turnNumber, kind: 'government', label: 'Rekonstrukcija', title: 'Vlada' })),
    { key: 'w', turnNumber: 27, kind: 'war', label: 'Početak rata', title: 'Počeo je rat' }, { key: 'p', turnNumber: 29, kind: 'peace', label: 'Kraj rata', title: 'Rat je završen' }
  ];
  const { tags } = buildDevelopmentChart({ statistics: { turns, states: [{ id: 5, series: long }] }, record: { ...record, simulation: { turnNumber: 40 } }, metricKey: 'population', milestones });
  const shown = tags.filter(({ row }) => row >= 0);
  assert.ok(['Početak rata +1', 'Kraj rata +1'].every((text) => shown.some((tag) => tag.text === text)));
  assert.ok(shown.length < tags.length, 'suvišne oznake vlade ostaju samo tačke');
  for (const left of shown) for (const right of shown) if (left !== right && left.row === right.row) assert.ok(left.left >= right.left + right.width || right.left >= left.left + left.width);
});

test('Hronika daje početak i kraj rata i prekretnice države sa kratkim natpisom', async () => {
  const id = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const stateId = await stateIdByName(id, 'Sever');
  const [{ name }] = await all('SELECT name FROM simulation_states WHERE id = ?;', [stateId]);
  const state = { id: stateId, name, color: '#111111' };
  const add = (type, turn, payload) => run(
    'INSERT INTO simulation_chronicle_events (simulation_id, turn_number, event_key, type, category, importance, payload) VALUES (?, ?, ?, ?, ?, ?, ?);',
    [id, turn, `${type}:${turn}`, type, 'politics', 50, JSON.stringify(payload)]
  );
  await add('capital_moved', 2, { state, from: { id: 1, name: 'Stari' }, to: { id: 2, name: 'Novi' } });
  await add('government_exile', 3, { state, occupiers: [] });
  const milestones = await getStateMilestones(id, stateId);
  assert.deepEqual(milestones.map(({ turnNumber, kind, label }) => [turnNumber, kind, label]), [[2, 'state', 'Prijestonica'], [3, 'government', 'Egzil']]);
});
