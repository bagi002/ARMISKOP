import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { RELATION_LEVELS, resolveRelationForecast, resolveRelationLevel } from '../../../shared/diplomacy/index.js';

// REQ-SW-1450 (Issue #915): skala odnosa sa nivoima iz zajedničkih pravila i republike u jednom redu.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { RELATION_BANDS, buildRelationScale } = load('utils/relationScaleUi.js');
const { groupRelationRows } = load('utils/relationGroupsUi.js');
const RelationScale = load('components/diplomacy/relations/RelationScale.jsx').default;
const { DataTable } = load('components/ui/index.js');
const h = React.createElement;
const scaleOf = (value) => buildRelationScale({ value, forecast: resolveRelationForecast(value) });

test('pojasevi pokrivaju cijelu skalu i prate zajedničke nivoe', () => {
  assert.deepEqual(RELATION_BANDS.map((band) => band.label), [...RELATION_LEVELS].reverse().map((level) => level.label));
  assert.equal(RELATION_BANDS.reduce((sum, band) => sum + band.width, 0), 100);
  for (const band of RELATION_BANDS) assert.equal(resolveRelationLevel(band.from).key, band.key);
  assert.doesNotMatch(readFileSync(new URL('../../../frontend/src/utils/relationScaleUi.js', import.meta.url), 'utf8'), /\b(15|50)\b/);
});

test('skala nosi sadašnju i sljedeću vrijednost i rastojanje do susjednih nivoa', () => {
  const scale = scaleOf(-8);
  assert.deepEqual([scale.now.x, scale.forecast.x, scale.forecast.value], [46, 46.2, -7.6]);
  assert.deepEqual(scale.distance.map((part) => part.text), ['Do nivoa Dobri (od +15) fali 23.', 'Ispod −15 pada na Hladni.']);
  assert.deepEqual(scaleOf(100).distance.map((part) => part.key), ['down']);
  assert.deepEqual(scaleOf(-100).distance.map((part) => part.key), ['up']);
  assert.match(scaleOf(49.6).distance[0].text, /fali manje od 1\./);
  assert.equal(buildRelationScale({ value: 5, forecast: null }).forecast, null);
});

test('vrijednost je i u tekstu, a prag za sporazum se ne izmišlja', async () => {
  const view = await mount(h(RelationScale, { row: { name: 'Alfa', value: -62, forecast: resolveRelationForecast(-62) } }));
  const meter = view.container.querySelector('[role="meter"]');
  assert.equal(meter.getAttribute('aria-valuetext'), 'Sada −62, neprijateljski. Sljedeći potez −59, neprijateljski');
  assert.match(view.container.textContent, /Sada −62.*Sljedeći potez −59/);
  assert.match(view.container.textContent, /O sporazumu odlučuje njihova vlada, tačnog praga nema\./);
  await view.unmount();
});

const row = (stateId, extra = {}) => ({ stateId, name: `D${stateId}`, value: stateId, awaitingCount: 0, atWar: false, hasCasusBelli: false, confederationLink: 'member', ...extra });
const ROWS = [row(1), row(2, { awaitingCount: 1 }), row(3, { value: -12 }), row(9, { confederationLink: null })];
const ids = (result) => result.rows.map((entry) => entry.stateId);
const group = (extra) => groupRelationRows(ROWS, { filter: 'all', query: '', isOpen: false, selectedId: null, ...extra });

test('sklopljen red pokazuje republiku koja čeka i izabranu, a otvoren sve', () => {
  const closed = group();
  assert.deepEqual(ids(closed), [2, 9]);
  assert.deepEqual([closed.groups[0].title, closed.groups[0].extra], ['Naše republike (3)', 'čeka tebe: 1 · najniži odnos −12']);
  assert.deepEqual(ids(group({ selectedId: '3' })), [2, 3, 9]);
  assert.deepEqual(ids(group({ isOpen: true })), [1, 2, 3, 9]);
  assert.equal(group({ isOwn: false }).groups[0].title, 'Republike konfederacije (3)');
  for (const extra of [{ filter: 'confederation' }, { query: 'D1' }]) assert.deepEqual([group(extra).groups, ids(group(extra)).length], [undefined, 4]);
  assert.equal(groupRelationRows(ROWS.slice(2), { filter: 'all', query: '' }).groups, undefined, 'jedna republika ostaje običan red');
  const allWait = groupRelationRows([row(1, { awaitingCount: 1 }), row(2, { awaitingCount: 1 })], { filter: 'all', query: '', onToggle() {} });
  assert.equal(allWait.groups[0].onToggle, undefined, 'kad ništa nije skriveno, nema šta da se otvori');
});

test('naslov dijela je dugme koje kaže da li je otvoren', async () => {
  let toggled = 0;
  const { rows, groups } = group({ onToggle: () => { toggled += 1; } });
  const view = await mount(h(DataTable, { label: 'Države', rowKey: 'stateId', columns: [{ key: 'name', label: 'Država', rowHeader: true }], rows, groups }));
  const button = view.container.querySelector('.ui-table-group-toggle');
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  await click(button);
  assert.equal(toggled, 1);
  assert.equal(view.container.querySelectorAll('.ui-table-group-toggle').length, 1);
  await view.unmount();
});
