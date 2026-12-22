import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildStateMiniMap } from '../../frontend/src/utils/stateMiniMapUi.js';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

// REQ-SW-1353 (Issue #937): isto pravilo vidljivosti susjeda na kartama Središta i Pregleda države.
const SRC = new URL('../../frontend/src/', import.meta.url);
const load = (name) => loadFrontendModule(fileURLToPath(new URL(name, SRC))).default;
const css = (name) => readFileSync(new URL(`styles/${name}`, SRC), 'utf8');
const render = (type, props) => renderInRouter(React.createElement(type, props), '/simulations/7');

const MAP = { cols: 4, rows: 1, landCells: [0, 1, 2, 3], holders: [5, 5, 9, 9], officials: [5, 5, 9, 9], anchors: {} };
const RECORD = {
  map: MAP,
  states: [{ id: 5, name: 'Moja država', color: '#247BB4' }, { id: 9, name: 'Susjedna država', color: '#A45A56' }],
  battles: [],
  cities: [
    { id: 1, name: 'Beograd', stateId: 5, cell: 0, isCapital: true },
    { id: 2, name: 'Niš', stateId: 5, cell: 1 },
    { id: 3, name: 'Vidljivo naselje', stateId: 9, cell: 2 },
    { id: 4, name: 'Skriveno naselje', stateId: 9, cell: 3, isCapital: true }
  ],
  fog: { visibleCells: [0, 1, 2] }
};

test('buildStateMiniMap daje isti rezultat na Središtu i Pregledu države i ne otkriva skrivena naselja', () => {
  const state = { id: 5, name: 'Moja država', territoryKm2: 200, cityCount: 2 };
  const hq = buildStateMiniMap(RECORD, state, { wholeMap: true, focused: true });
  const overview = buildStateMiniMap(RECORD, state, { focused: true });
  assert.deepEqual(overview, hq);
  assert.ok(hq.fog, 'magla je prisutna na obje fokusirane karte');
  assert.deepEqual(hq.cities.map((city) => city.name), ['Beograd', 'Niš', 'Vidljivo naselje']);
  assert.equal(hq.regions.length, 2, 'oblik susjedne države ostaje prisutan u kadru');

  assert.equal(buildStateMiniMap(RECORD, state).fog, null, 'klasični Pregled ostaje bez magle');
  assert.ok(buildStateMiniMap(RECORD, state, { wholeMap: true }).fog, 'klasično Središte zadržava maglu');

  const noFog = buildStateMiniMap({ ...RECORD, fog: null }, state, { focused: true });
  assert.equal(noFog.fog, null);
  assert.equal(noFog.cities.length, 4);
});

test('MapPreview i StateTerritoryCard renderuju isti sloj magle sa evenodd pravilom i legendom', () => {
  const MapPreview = load('components/headquarters/MapPreview.jsx');
  const StateTerritoryCard = load('components/state/overview/StateTerritoryCard.jsx');
  const state = { id: 5, name: 'Moja država', color: '#247BB4', territoryKm2: 200, cityCount: 2 };

  const hqHtml = render(MapPreview, {
    simulationId: 7, state, focused: true, preview: { record: RECORD, isLoading: false, error: '', reload() {} }
  });
  const overviewHtml = render(StateTerritoryCard, {
    simulationId: 7, mapRecord: RECORD, state, stateColor: state.color, onOpenSection() {}
  });

  for (const html of [hqHtml, overviewHtml]) {
    assert.match(html, /class="hq-map-frame"/);
    assert.match(html, /class="so-minimap-fog"[^>]*fill-rule="evenodd"/);
    assert.match(html, /Vidljivo naselje/);
    assert.doesNotMatch(html, /Skriveno naselje/);
  }
  assert.match(hqHtml, /Zasjenjeno: izvan vidokruga/);
  assert.match(overviewHtml, /Izvan vidokruga/);

  const overviewNoFog = render(StateTerritoryCard, {
    simulationId: 7, mapRecord: { ...RECORD, fog: null }, state, stateColor: state.color, onOpenSection() {}
  });
  assert.doesNotMatch(overviewNoFog, /so-minimap-fog/);
  assert.doesNotMatch(overviewNoFog, /Izvan vidokruga/);
});

test('CSS fokusirane karte koristi jedno poluprovidno pravilo za maglu i susjede na oba ekrana', () => {
  const previewCss = css('ks-headquarters-preview.css');
  const hqCss = css('ks-headquarters.css');
  const stateCss = css('ks-state-work.css');

  const fogMatch = previewCss.match(/\.hq-map-frame \.so-minimap-fog\s*\{([^}]*)\}/);
  assert.ok(fogMatch, 'zajedničko pravilo za maglu mora postojati pod .hq-map-frame');
  assert.match(fogMatch[1], /fill:\s*var\(--ks-okvir\)/);
  const opacityMatch = fogMatch[1].match(/fill-opacity:\s*([0-9.]+)/);
  assert.ok(opacityMatch, 'magla mora imati eksplicitan fill-opacity');
  const opacity = Number(opacityMatch[1]);
  assert.ok(opacity > 0 && opacity < 1, `magla mora biti poluprovidna, a ne ${opacity}`);

  assert.match(previewCss, /\.hq-map-frame \.so-minimap-other\s*\{/);
  assert.match(previewCss, /\.hq-map-frame \.so-minimap-mine\s*\{/);
  assert.doesNotMatch(previewCss, /\.ks-hq \.hq-map \.so-minimap-(fog|other|mine)/);
  assert.doesNotMatch(hqCss, /\.ks-hq \.hq-map \.so-minimap-(fog|other|mine)/);
  assert.doesNotMatch(stateCss, /\.ks-state-map \.so-minimap-(fog|other|mine)/);
  assert.match(stateCss, /\.ks-state-map-legend \.is-fog\s*\{/);
});
