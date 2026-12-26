import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { packRanges, packValues } from '../../../shared/chronicle/cellRuns.js';

// REQ-SW-1426 (Issue #1026): konfederacija na karti granica u Hronici.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { createPictureDesk } = load('utils/newspaper/paperPictures.js');
const { fitFrame, layoutMapLabels } = load('utils/newspaper/paperMap.js');
const PaperMap = load('components/newspaper/PaperMap.jsx').default;
const { listEditionHolders } = await import('../../src/repositories/simulationChronicleVisualsRepository.js');

// Četiri jednaka pojasa: 1 i 2 su članice konfederacije 9, a 3 i 4 su samostalne.
const cells = Array.from({ length: 1600 }, (_, cell) => cell);
const holders = cells.map((cell) => Math.floor((cell % 40) / 10) + 1);
const previous = holders.map((holder, cell) => (cell === 805 ? 2 : holder));
const names = { 1: 'Alfa', 2: 'Beta', 3: 'Gama', 4: 'Delta', 9: 'Savez' };
const record = (extra = {}) => ({ cols: 40, rows: 40, land: packRanges(cells), holders: packValues(holders), previous: packValues(previous), states: names, cities: [], wars: {}, confederations: { 9: [1, 2] }, former: {}, ...extra });
const story = (type, ...ids) => ({ key: `${type}:${ids}`, type, category: 'politics', links: ids.map((id) => ({ kind: 'state', id, label: names[id] })) });
const desk = (extra) => createPictureDesk({ edition: { year: 1950, visuals: { map: record(extra) } }, seed: '1:1' });
const labelsOf = (picture) => {
  const view = fitFrame(picture.frame, 1);
  return layoutMapLabels(picture.news, view, { ...picture, scale: view.width / 600 }).labels.map(({ name }) => name).sort();
};
const markup = (picture) => renderInRouter(React.createElement(PaperMap, { picture, height: 300 }), '/');
const count = (html, className) => html.split(className).length - 1;

test('karta svijeta: konfederacija je jedna država, a članice imaju tanku isprekidanu granicu bez natpisa', () => {
  const picture = desk().worldMap();
  assert.deepEqual(labelsOf(picture), ['Delta', 'Gama', 'Savez']);
  const html = markup(picture);
  assert.equal(count(html, 'paper-map-border is-union'), 1);
  assert.equal(count(html, 'paper-map-border is-member'), 2);
  assert.match(picture.caption, /deblja: konfederacija/);
  assert.ok(picture.caption.length <= 90, 'potpis karte svijeta staje u jedan red');
  assert.match(html, /paper-map-changed/, 'promjena vlasnika između članica ostaje vidljiva');
});

test('vijest o republici pokazuje i republike, a vijest o konfederaciji ističe cijelu njenu teritoriju', () => {
  const exit = desk().forStory({ story: story('confederation_left', 9, 1) });
  assert.deepEqual([exit.stateIds, exit.openIds], [[9, 1], [9]]);
  assert.ok(['Alfa', 'Beta'].every((name) => labelsOf(exit).includes(name)));
  assert.match(exit.caption, /Na karti: Savez i Alfa\. Deblja granica: Savez\./);
  const treaty = desk().forStory({ story: story('diplo_treaty_signed', 9, 3) });
  assert.deepEqual([treaty.stateIds, treaty.openIds], [[9, 3], []]);
  assert.ok(labelsOf(treaty).includes('Savez') && !labelsOf(treaty).includes('Alfa'));
  assert.ok(treaty.frame.width >= desk().forStory({ story: story('diplo_treaty_signed', 1, 3) }).frame.width * 0.9);
  const founded = desk().forStory({ story: story('confederation_founded', 9, 1, 2) });
  assert.deepEqual([founded.stateIds, founded.openIds], [[9], [9]], 'spisak svih članica je jedna istaknuta konfederacija');
  const conflict = desk().forStory({ story: story('war_start', 1, 2) });
  assert.deepEqual([conflict.stateIds, conflict.openIds], [[1, 2], [9]]);
});

test('raspad ističe teritoriju bivše konfederacije, a izdanje bez podatka se otvara kao ranije', () => {
  const dissolved = desk({ confederations: {}, former: { 9: [1, 2] } }).forStory({ story: story('confederation_dissolved', 9, 1, 2) });
  assert.deepEqual([dissolved.stateIds, dissolved.openIds], [[9], []]);
  assert.ok(['Alfa', 'Beta'].every((name) => labelsOf(dissolved).includes(name)));
  assert.equal(count(markup(dissolved), 'is-union'), 0);
  const old = desk({ confederations: undefined, former: undefined });
  assert.deepEqual(labelsOf(old.worldMap()), ['Alfa', 'Beta', 'Delta', 'Gama']);
  assert.equal(count(markup(old.worldMap()), 'is-union') + count(markup(old.worldMap()), 'is-member'), 0);
  assert.equal(old.worldMap().caption, 'Granice država na dan izdanja. Crveno: promijenilo vlasnika od prošlog broja.');
});

test('članstvo se čita iz snimka izdanja, ne iz sadašnjeg stanja', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const north = await stateIdByName(simulationId, 'Sever');
  const add = (turn, politics) => run(
    `INSERT INTO simulation_chronicle_editions (simulation_id, turn_number, year, month, headline, content, stats, snapshot) VALUES (?, ?, 1950, 1, 'x', '{}', '[]', ?);`,
    [simulationId, turn, JSON.stringify({ map: { cols: 2, rows: 1, holders: [2, north] }, politics })]);
  await add(101, { confederations: { [north]: [north] } });
  await add(102, { confederations: {} });
  await add(103, undefined);
  assert.deepEqual((await listEditionHolders(simulationId, 101)).confederations, { [north]: [north] });
  const after = await listEditionHolders(simulationId, 102);
  assert.deepEqual([after.confederations, after.previousConfederations], [{}, { [north]: [north] }]);
  assert.equal((await listEditionHolders(simulationId, 103)).confederations, null);
});
