import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { buildStateIndicators, formatShort, isIndicatorsCompact } from '../../../frontend/src/utils/stateIndicatorsUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1445 (Issue #905): „Stanje države“ na Središtu.
const { getStateIndicatorsRecord } = await import('../../src/services/stateIndicators/stateIndicatorService.js');
const { collectNeighborPowers } = await import('../../src/services/diplomacy/neighborPowers.js');
const { getSimulationStatisticsRecord } = await import('../../src/services/simulationStatisticsService.js');
const { listIndicatorHistory } = await import('../../src/repositories/stateIndicatorRepository.js');
const { recordTurnSnapshot } = await import('../../src/repositories/simulationStatisticsRepository.js');
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));

const point = (budget, relation, extra = {}) => ({ turnNumber: 1, budget, population: 900, armyPoints: 50, territory: 100, relation, ...extra });
const record = (now, history, neighborCount = 2) => ({ turnNumber: 3, stateId: 5, neighborCount, now, history });
const view = (value) => buildStateIndicators(value, { simulationId: 7, stateId: 5 });

test('susjed je konfederacija umjesto članice, a sopstvena sila nije susjed', () => {
  const confederationOf = new Map([[1, 9], [2, 9], [4, 8]]);
  const neighborsOf = new Map([[1, new Set([2, 3])], [2, new Set([1, 4])], [9, new Set()]]);
  const list = (stateId) => [...collectNeighborPowers({ stateId, confederationOf, neighborsOf })].sort();
  assert.deepEqual(list(9), [3, 8], 'konfederacija ima granice svih članica');
  assert.deepEqual(list(1), [3], 'republika nema svoju konfederaciju za susjeda');
});

test('istorija i sadašnja vrijednost su iste kao u statistici, a prosjek broji i odnos 0', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const north = await stateIdByName(simulationId, 'Sever');
  const south = await stateIdByName(simulationId, 'Jug');
  const first = await getStateIndicatorsRecord(simulationId, north);
  assert.deepEqual(first.history, []);
  await run('INSERT OR REPLACE INTO simulation_relations (simulation_id, state_a_id, state_b_id, value) VALUES (?, ?, ?, 30);', [simulationId, Math.min(north, south), Math.max(north, south)]);
  await recordTurnSnapshot(simulationId);
  await run('UPDATE simulations SET turn_number = turn_number + 1 WHERE id = ?;', [simulationId]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + 500 WHERE id = ?;', [north]);
  const next = await getStateIndicatorsRecord(simulationId, north);
  const known = (await getSimulationStatisticsRecord(simulationId)).states.find((state) => Number(state.id) === north).series.at(-1);
  assert.deepEqual([next.history[0].budget, next.history[0].population, next.history[0].armyPoints], [known.budget, known.population, known.armyPoints]);
  assert.equal(next.now.budget - next.history[0].budget, 500);
  const read = async (ids) => (await listIndicatorHistory(simulationId, north, ids, 99, 11))[0].relation;
  assert.deepEqual([await read([south]), await read([south, 999]), await read([])], [30, 15, null]);
  await run('DELETE FROM simulation_relation_turn_stats WHERE simulation_id = ?;', [simulationId]);
  assert.equal(await read([south]), null, 'nezabilježen odnos nije nula');
  await assert.rejects(getStateIndicatorsRecord(simulationId, 999999), { code: 'state_not_found' });
});

test('promjena ima smjer i riječ, a prvi potez nema nulu', () => {
  const { tiles, territory } = view(record(point(1500, 12.44), [point(1000, 13, { population: 900 })]));
  assert.deepEqual(tiles.map(({ key, value, hint, tone }) => [key, value, hint, tone]), [
    ['budget', '1.500 EUR', '▲ 500 EUR', 'good'], ['population', '900', 'bez promjene', 'even'],
    ['armyPoints', '50 BP', 'bez promjene', 'even'], ['relation', '+12,4', '▼ 0,6', 'bad']
  ]);
  assert.deepEqual(tiles.map(({ to }) => to.split('tab=')[1]), ['economy', 'people', 'armies', 'relations']);
  assert.equal(territory.hint, 'bez promjene');
  const first = view(record(point(1500, 0), []));
  assert.ok(first.tiles.every(({ hint, points }) => hint === 'trend poslije prvog poteza' && points.length === 1));
  const unknown = view(record(point(-20, null), [point(1, null)], 0)).tiles;
  assert.deepEqual([unknown[0].value, unknown[3].value, unknown[3].hint], ['−20 EUR', '—', 'nema susjeda']);
  assert.equal(view(record(point(1, 5), [point(1, null)])).tiles[3].hint, 'promjena poslije ovog poteza');
  assert.deepEqual([19461635, 679162, 5148, -1500000].map(formatShort), ['19,5 mil.', '679 hilj.', '5.148', '−1,5 mil.']);
});

test('sa mnogo zadataka pokazatelji su jedan red, a puna vrijednost ostaje u nazivu', () => {
  assert.deepEqual([4, 5].map(isIndicatorsCompact), [false, true]);
  const { writeScreenRecord } = load('utils/screenMemory.js');
  const { screenRecords } = load('utils/screenRecords.js');
  const StateIndicators = load('components/headquarters/StateIndicators.jsx').default;
  writeScreenRecord(screenRecords.indicators(7, 5), record(point(19461635, 4), [point(19000000, 4)]));
  const render = (isCompact) => renderInRouter(React.createElement(StateIndicators, { simulationId: 7, stateId: 5, isCompact }), '/simulations/7');
  const full = render(false);
  assert.match(full, /19\.461\.635 EUR[\s\S]*ks-hq-line is-good[\s\S]*Odnos sa susjedima/);
  assert.doesNotMatch(full, /is-compact/);
  const compact = render(true);
  assert.match(compact, /is-compact[\s\S]*aria-label="Kasa: 19\.461\.635 EUR, ▲ 461\.635 EUR"[\s\S]*19,5 mil\.[\s\S]*▲/);
  assert.doesNotMatch(compact, /ks-hq-line/);
});
