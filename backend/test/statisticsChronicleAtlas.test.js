import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  resolveStatisticsPeriod, resolveStatisticsTab, statisticsPeriodSearch, statisticsStateSearch, statisticsTabSearch
} from '../../frontend/src/utils/statisticsNavigationUi.js';
import { buildSeriesTableRows, legendRows, moveChartIndex } from '../../frontend/src/utils/statisticsChartUi.js';
import { STATE_METRICS } from '../../frontend/src/utils/statisticsUi.js';
import {
  adjacentEditions, archiveFilterSearch, chronicleEditionPath, editionSearch, readArchiveFilters, resolveEditionTurn
} from '../../frontend/src/utils/chronicleArchiveUi.js';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

// Statistika i hronika u Atlasu (REQ-SW-1080, REQ-SW-1081).
const fromFrontend = (file) => fileURLToPath(new URL(`../../frontend/src/${file}`, import.meta.url));
const TURNS = [{ turnNumber: 1, month: 1, year: 1960 }, { turnNumber: 2, month: 4, year: 1960 }, { turnNumber: 3, month: 7, year: 1960 }];
const LINES = [
  { key: 1, label: 'Jugoslavija', color: '#3987e5', values: new Map([[1, 100], [2, 150], [3, 210]]) },
  { key: 2, label: 'Rumunija', color: '#d95926', values: new Map([[1, 90], [2, 120]]) }
];

test('adresa statistike čuva period, a nepoznate vrijednosti vraća na Pregled i sve poteze', () => {
  const start = new URLSearchParams('tab=armies&period=12');
  const opened = statisticsStateSearch(start, 5, 'income');
  assert.equal(opened.get('tab'), 'states');
  assert.equal(opened.get('state'), '5');
  assert.equal(opened.get('metric'), 'income');
  assert.equal(opened.get('period'), '12');
  const overview = statisticsTabSearch(opened, 'overview');
  assert.equal(overview.toString(), 'period=12');
  assert.equal(statisticsPeriodSearch(overview, 'all').has('period'), false);
  assert.equal(resolveStatisticsTab('cities'), 'overview');
  assert.equal(resolveStatisticsTab('military'), 'military');
  assert.equal(statisticsTabSearch(opened, 'military').get('tab'), 'military');
  assert.equal(resolveStatisticsPeriod('99'), 'all');
});

test('svaki pokazatelj države ima jedinicu za osu, legendu i tabelu', () => {
  assert.ok(STATE_METRICS.every((metric) => typeof metric.unit === 'string' && metric.unit.length > 0));
});

test('legenda prati izabrani potez, a tastatura ga pomjera u granicama grafikona', () => {
  assert.deepEqual(legendRows(LINES, TURNS).map((row) => row.value), [210, 120]);
  assert.deepEqual(legendRows(LINES, TURNS, 0).map((row) => row.value), [100, 90]);
  assert.equal(legendRows(LINES, TURNS, 2)[1].value, undefined);
  assert.equal(moveChartIndex(3, null, 'ArrowLeft'), 2);
  assert.equal(moveChartIndex(3, 0, 'ArrowLeft'), 0);
  assert.equal(moveChartIndex(3, 1, 'ArrowRight'), 2);
  assert.equal(moveChartIndex(3, 1, 'Home'), 0);
  assert.equal(moveChartIndex(3, 1, 'Escape'), null);
  assert.equal(moveChartIndex(3, 1, 'Enter'), 1);
  const rows = buildSeriesTableRows(TURNS, LINES);
  assert.deepEqual(rows.map((row) => row.id), [3, 2, 1]);
  assert.equal(rows[0].values[2], undefined);
});

test('grafikon prikazuje jedinicu, legendu sa vrijednostima i fokus za tastaturu; tabela iste brojeve', () => {
  const Chart = loadFrontendModule(fromFrontend('components/StatisticsLineChart.jsx')).default;
  const format = (value) => `${value} km²`;
  const chart = renderInRouter(React.createElement(Chart, { turns: TURNS, lines: LINES, formatValue: format, unit: 'km²', label: 'Teritorija' }));
  assert.match(chart, /class="stats-chart-unit"[^>]*>km²</);
  assert.match(chart, /tabindex="0" role="group" aria-label="Teritorija \(km²\)\. Strelice lijevo i desno biraju potez\."/);
  assert.match(chart, /Posljednji potez: 3 · 07\/1960[\s\S]*Jugoslavija[\s\S]*210 km²[\s\S]*Rumunija[\s\S]*120 km²/);
  const Table = loadFrontendModule(fromFrontend('components/StatisticsSeriesTable.jsx')).default;
  const table = renderInRouter(React.createElement(Table, { turns: TURNS, lines: LINES, formatValue: format, unit: 'km²', label: 'Teritorija' }));
  assert.match(table, /<caption>Jedinica: km²<\/caption>/);
  assert.match(table, /<th scope="row"[^>]*><span class="stats-table-turn">3 · 07\/1960[\s\S]*210 km²/);
});

test('filteri i izdanje hronike su u adresi; Središte i hronika poslije poteza vode na tačno izdanje', () => {
  const params = archiveFilterSearch(new URLSearchParams('turn=7'), { q: 'rat', category: 'war', stateId: '4', year: '' });
  assert.equal(params.toString(), 'turn=7&q=rat&category=war&state=4');
  assert.deepEqual(readArchiveFilters(params), { q: 'rat', category: 'war', stateId: '4', year: '' });
  assert.equal(resolveEditionTurn(params), 7);
  assert.equal(resolveEditionTurn(new URLSearchParams('turn=abc')), null);
  assert.equal(editionSearch(params, 5).get('turn'), '5');
  assert.equal(editionSearch(params, 5).get('q'), 'rat');
  const editions = [{ turnNumber: 9 }, { turnNumber: 8 }, { turnNumber: 7 }];
  assert.deepEqual(adjacentEditions(editions, 8), { newer: 9, older: 7 });
  assert.deepEqual(adjacentEditions(editions, 9), { newer: null, older: 8 });
  assert.deepEqual(adjacentEditions(editions, 4), { newer: null, older: null });
  assert.equal(chronicleEditionPath(3, 12), '/simulations/3/chronicle?turn=12');
  assert.equal(chronicleEditionPath(3, undefined), '/simulations/3/chronicle');
});

test('traka čitača imenuje izdanje i gasi prelaz na krajevima arhive', () => {
  const Bar = loadFrontendModule(fromFrontend('components/chronicle/ChronicleReaderBar.jsx')).default;
  const html = renderInRouter(React.createElement(Bar, {
    edition: { turnNumber: 9, month: 10, year: 1961 }, selectedTurn: 9, newer: null, older: 8, onSelect() {}
  }));
  assert.match(html, /Izdanje br\. 9 · oktobar 1961, potez 9/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Novije izdanje<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>Starije izdanje<\/button>/);
});
