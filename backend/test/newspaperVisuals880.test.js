import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { packRanges, packValues, unpackRanges, unpackValues } from '../../shared/chronicle/cellRuns.js';
import { buildSectionCharts, buildStoryCharts } from '../src/services/chronicle/chronicleCharts.js';
import { buildMapSnapshot } from '../src/services/chronicle/chronicleVisualsService.js';
import { loadFrontendModule } from './frontendRenderHarness.js';

// REQ-SW-1380 i REQ-SW-1381 (Issue #880): arhivske fotografije, karte i grafikoni u Hronici.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/utils/newspaper/${name}`, import.meta.url)));
const { PHOTOS, SOURCES_PATH, createPhotoDesk } = load('photoLibrary.js');
const { frameOfStates, fitFrame, mapNames, prepareNewsMap } = load('paperMap.js');
const { formatChartValue, lineGeometry } = load('paperChart.js');
const PUBLIC = new URL('../../frontend/public', import.meta.url);

test('svaka fotografija postoji, ima autora i zapisana je u izvorima; viška nema', () => {
  const files = fs.readdirSync(new URL(`${PUBLIC}/novine/`)).filter((name) => name.endsWith('.webp')).map((name) => name.slice(0, -5));
  assert.deepEqual([...files].sort(), PHOTOS.map((photo) => photo.id).sort());
  const sources = fs.readFileSync(new URL(`${PUBLIC}${SOURCES_PATH}`), 'utf8');
  assert.equal(new Set(PHOTOS.map((photo) => photo.source)).size, PHOTOS.length, 'nijedan izvornik se ne ponavlja');
  for (const photo of PHOTOS) {
    assert.ok(photo.author && photo.caption && photo.themes.length, photo.id);
    assert.ok(sources.includes(`id="${photo.id}"`) && sources.includes(photo.source), `${photo.id} nije u izvorima`);
  }
});

test('izdanje uvijek bira iste fotografije i nijednu dva puta', () => {
  const stories = Array.from({ length: 40 }, (_, index) => ({ key: `vijest:${index}`, type: 'war_start', category: ['war', 'un', 'economy', 'industry'][index % 4], links: [] }));
  const choose = (seed) => {
    const desk = createPhotoDesk(seed);
    return stories.map((story) => desk.forStory(story)?.id);
  };
  assert.deepEqual(choose('9:12'), choose('9:12'));
  assert.notDeepEqual(choose('9:12'), choose('9:13'));
  const used = choose('9:12').filter(Boolean);
  assert.equal(new Set(used).size, used.length);
  const desk = createPhotoDesk('1:1');
  const { themes } = desk.forStory({ key: 'un:1', type: 'un_resolution', category: 'un', links: [] });
  assert.ok(themes.some((theme) => ['un', 'glasanje', 'zastave'].includes(theme)), 'vijest o UN dobija sliku o UN');
  assert.match(desk.forStory({ key: 'x', type: 'city_occupied', category: 'war', links: [{ kind: 'city', id: 1, label: 'Mostar' }] }).id, /most/);
});

test('sažeti zapis karte vraća iste ćelije', () => {
  const holders = [1, 1, 1, 0, 2, 2, 1];
  assert.deepEqual(unpackValues(packValues(holders)), holders);
  assert.deepEqual(unpackRanges(packRanges([3, 4, 5, 9, 11, 12])), [3, 4, 5, 9, 11, 12]);
  assert.deepEqual(unpackValues(buildMapSnapshot({ cols: 4, rows: 2, holders }).holders), holders);
  assert.equal(buildMapSnapshot(null), null);
});

test('novinska karta uokviruje države iz vijesti i zna šta je promijenilo vlasnika', () => {
  const cells = Array.from({ length: 400 }, (_, cell) => cell);
  const holders = cells.map((cell) => (cell % 20 < 10 ? 1 : 2));
  const previous = holders.map((holder, cell) => (cell === 210 ? 1 : holder));
  const news = prepareNewsMap({ cols: 20, rows: 20, land: packRanges(cells), holders: packValues(holders), previous: packValues(previous), states: { 1: 'Alfa', 2: 'Beta' }, cities: [] });
  assert.deepEqual(news.changedCells, [210]);
  const frame = fitFrame(frameOfStates(news, [1, 2]), 1.5);
  assert.ok(Math.abs(frame.height / frame.width - 1.5) < 0.01);
  assert.equal(frameOfStates(news, [1, 2]).hasChanges, true);
  assert.deepEqual(mapNames(news, [1, 2, 7]), ['Alfa', 'Beta']);
});

const history = [1, 2, 3, 4].map((turnNumber) => ({
  turnNumber, world: { armyPoints: turnNumber * 100, activeWars: 1, population: 5 },
  states: Object.fromEntries([1, 2, 3, 4].map((id) => [id, { name: `Država ${id}`, territory: 10 * id, armyPoints: turnNumber * id, population: 100 * id, income: 5, gdpPerCapita: id, knowledge: id }]))
}));

test('grafikon uz vijest pokazuje istu državu, a skrivene države ne ulaze u poredak', () => {
  const story = { key: 'army_growth:2:4', type: 'army_growth', links: [{ kind: 'state', id: 2 }] };
  const chart = buildStoryCharts([story], history)[story.key];
  assert.equal(chart.kind, 'line');
  assert.deepEqual(chart.points.map((point) => point.value), [2, 4, 6, 8]);
  assert.deepEqual(buildStoryCharts([story], history, new Set([2])), {}, 'država u egzilu se ne otkriva');
  const [bars] = buildSectionCharts(history, new Set([4])).war;
  assert.deepEqual(bars.rows.map((row) => row.id), [3, 2, 1]);
  assert.deepEqual(buildStoryCharts([story], history.slice(-2)), {}, 'dva izdanja nisu dovoljna za liniju');
});

test('linija ostaje u okviru i kada se vrijednost ne mijenja', () => {
  const flat = lineGeometry([1, 2, 3].map((turn) => ({ turn, value: 7 })));
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(flat)));
  assert.match(formatChartValue(1234567, 'EUR'), /1[.,]2|1\.234\.567/);
});
