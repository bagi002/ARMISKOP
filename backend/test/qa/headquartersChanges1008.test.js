import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { buildHomeChanges } from '../../../frontend/src/utils/headquartersChangesUi.js';
import { buildReportView } from '../../../frontend/src/utils/turnReport/turnReportView.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1423 (Issue #1008, #906): na Središtu su promjene i događaji moje države, bez vijesti iz svijeta.
const { getTurnReport } = await import('../../src/services/turnReport/turnReportService.js');
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const StateChanges = load('components/headquarters/StateChanges.jsx').default;
const { TurnReportProvider } = load('context/TurnReportContext.jsx');

const metrics = { before: { territory: 100, population: 1000, armyPoints: 50, soldiers: 9 }, after: { territory: 90, population: 1200, armyPoints: 50, soldiers: 9 } };
const cash = { before: 1000, after: 1500, change: 500, announcedAfter: null, rows: [] };
const state = (id, name, extra = {}) => ({ id, name, isGone: false, spent: [], actions: [], expired: [], metrics, cash, ...extra });
const story = (key, category, stateIds, links) => ({ key, category, title: `Vijest ${key}`, body: '', stateIds, links });
const report = (home, states = [state(5, 'Alfa')]) => ({ turnNumber: 4, isCurrent: true, year: 1960, month: 1, states, chronicle: { turnNumber: 4, homeTotal: home.length, home, world: story('svijet', 'un', [], []) } });

test('brojevi su isti kao u izvještaju poteza, a događaj vodi na svoje mjesto', () => {
  const record = report([
    story('a', 'war', [5], [{ kind: 'state', id: 5 }, { kind: 'city', id: 8 }, { kind: 'battle', id: 3, warId: 2 }]),
    story('b', 'industry', [5], [{ kind: 'state', id: 5 }, { kind: 'city', id: 8 }]), story('c', 'record', [5], [])
  ]);
  const changes = buildHomeChanges(record, 5, 7);
  const view = buildReportView(record, '5');
  assert.deepEqual(changes.metrics.map(({ key, value, change }) => [key, value, change]), [
    ['cash', view.cash.after, view.cash.change],
    ...['population', 'armyPoints', 'territory'].map((key) => { const row = view.metrics.find((metric) => metric.key === key); return [key, row.value, row.change]; })
  ]);
  assert.deepEqual(changes.metrics.map(({ tone }) => tone), ['good', 'good', 'even', 'bad']);
  assert.deepEqual(changes.events.map(({ key, to }) => [key, to]), [['a', '/simulations/7/wars/2/battles/3'], ['b', '/simulations/7/cities/8']]);
  assert.equal(changes.moreCount, 1);
});

test('vođena država vidi samo svoje događaje i brojeve', () => {
  const record = report([story('a', 'war', [5], []), story('b', 'war', [6], [])], [state(5, 'Alfa'), state(6, 'Beta', { cash: { ...cash, after: 900, change: -100 } })]);
  const beta = buildHomeChanges(record, 6, 7);
  assert.deepEqual([beta.events.map(({ key }) => key), beta.metrics[0].value], [['b'], '900 EUR']);
  assert.equal(buildHomeChanges(record, 9, 7), null, 'država preuzeta poslije obračuna ne pokazuje tuđe brojeve');
});

test('prije prvog poteza nema nula, a bez događaja je traka jedan red', () => {
  const view = (record) => renderInRouter(
    React.createElement(TurnReportProvider, { value: { open() {}, reload() {}, record: { status: 'ready', error: '', report: null, ...record } } }, React.createElement(StateChanges, { simulationId: 7, stateId: 5 })), '/simulations/7');
  const first = view({});
  assert.match(first, /is-compact[\s\S]*Promjena još nema\. Prve stižu/);
  assert.doesNotMatch(first, /hq-change-metrics|>0</);
  const quiet = view({ report: report([]) });
  assert.match(quiet, /is-compact[\s\S]*1\.200[\s\S]*Hronika ovog poteza nema događaja kod nas/);
  assert.match(view({ report: { ...report([]), chronicle: null } }), /još nije stiglo/);
  const busy = view({ report: report([story('a', 'war', [5], []), story('b', 'war', [5], []), story('c', 'war', [5], [])]) });
  assert.doesNotMatch(busy, /is-compact|Vijest c|Vijest svijet/);
  assert.match(busy, /Izvještaj poteza · još 1/);
  assert.match(busy, /chronicle\?turn=4/);
  assert.match(view({ status: 'error', error: 'Nema veze.' }), /Promjene nisu učitane[\s\S]*Pokušaj ponovo/);
});

test('konfederacija vidi i vijesti članice koju ne vodi, a rat i mir su prvi', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const { lastID: playerId } = await run("INSERT INTO simulation_players (simulation_id, name, color, seat_order) VALUES (?, 'Igrač', '#446688', 0);", [simulationId]);
  const north = await stateIdByName(simulationId, 'Sever');
  const south = await stateIdByName(simulationId, 'Jug');
  const content = JSON.stringify(state(north, 'Sever'));
  await run('INSERT INTO simulation_turn_reports (simulation_id, turn_number, state_id, player_id, is_complete, content) VALUES (?, 1, ?, ?, 1, ?);', [simulationId, north, playerId, content]);
  const news = (key, type, id) => ({ key, type, category: 'war', title: key, body: '', links: [{ kind: 'state', id, label: 'X' }] });
  const edition = { lead: news('svijet', 'peace', 99999), stories: [news('fabrika', 'factory_built', north), news('mir', 'peace', north), news('članica', 'factory_built', south)], briefs: [] };
  await run("INSERT INTO simulation_chronicle_editions (simulation_id, turn_number, year, month, headline, content) VALUES (?, 1, 1960, 1, 'x', ?);", [simulationId, JSON.stringify(edition)]);
  const keys = async () => (await getTurnReport(simulationId, Number(playerId))).chronicle.home.map(({ key }) => key);
  assert.deepEqual(await keys(), ['mir', 'fabrika']);
  await run('INSERT INTO simulation_confederation_members (simulation_id, confederation_state_id, member_state_id, contribution_percent) VALUES (?, ?, ?, 10);', [simulationId, north, south]);
  assert.deepEqual(await keys(), ['mir', 'fabrika', 'članica']);
});
