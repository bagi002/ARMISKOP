import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildContextMenuItems } from '../../../frontend/src/utils/mapContextMenuUi.js';
import { resolveMapEscape } from '../../../frontend/src/utils/mapScreenUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-955: alati, legenda i desni detalj mape, vojni slojevi u Stabu i redoslijed Esc.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const source = (path) => readFileSync(new URL(path, SRC), 'utf8');
const component = (name) => loadFrontendModule(new URL(`components/map/${name}.jsx`, SRC).pathname).default;

test('Esc sa više slojeva zatvara jedan po jedan, a pauza dolazi tek na kraju', () => {
  const layers = { hasFinder: true, hasMenu: true, hasPendingOrder: true, isAirBaseActive: true, hasUnitSelection: true, hasSelection: true };
  const flags = { finder: 'hasFinder', menu: 'hasMenu', pending: 'hasPendingOrder', airBase: 'isAirBaseActive', units: 'hasUnitSelection', selection: 'hasSelection' };
  const order = [];
  for (let step = resolveMapEscape(layers); step !== 'pass'; step = resolveMapEscape(layers)) {
    order.push(step);
    layers[flags[step]] = false;
  }
  assert.deepEqual(order, ['finder', 'menu', 'pending', 'airBase', 'units', 'selection']);
});

test('Esc: spisak u HUD-u i dijalog imaju prednost, držana tipka ne preskače slojeve, polje prvo gubi fokus', () => {
  assert.equal(resolveMapEscape({ hasSelection: true }, { isOtherLayerOpen: true }), 'pass');
  assert.equal(resolveMapEscape({ hasSelection: true }, { isRepeat: true }), 'swallow');
  assert.equal(resolveMapEscape({}, { isRepeat: true }), 'swallow');
  assert.equal(resolveMapEscape({ hasUnitSelection: true }, { isPanelField: true }), 'blur');
  assert.equal(resolveMapEscape({ hasFinder: true, hasSelection: true }, { isPanelField: true }), 'finder');
});

test('desni klik bez ijedne moguće radnje nema stavki, pa ne ostavlja nevidljiv meni', () => {
  const ownStateIds = new Set([1]);
  assert.deepEqual(buildContextMenuItems({ target: { kind: 'state', cell: 4 }, ownStateIds, airborneOnly: true }), []);
  assert.deepEqual(buildContextMenuItems({ target: { kind: 'state', cell: 4 }, ownStateIds }).map((item) => item.key), ['move']);
  const ownCity = { kind: 'city', city: { id: 3, stateId: 1, cell: 4 } };
  assert.deepEqual(buildContextMenuItems({ target: ownCity, ownStateIds, airborneOnly: true }).map((item) => item.key), ['rebase-city']);
  assert.match(source('components/map/SimulationMapView.jsx'), /commandable\.length && items\.length \?/);
});

test('legenda odvaja boje država od vojnih oznaka u Štabu i nosi razmjeru', () => {
  const props = { entries: [{ key: '1', name: 'Alfa', color: '#112233', km2: 300, isMine: true }], map: { landCells: [1, 2], cellKm2: 100 }, onHover() {}, onClose() {} };
  const html = renderInRouter(React.createElement(component('MapLegend'), { ...props, hasHatch: true, hasFog: true }));
  assert.match(html, /<details class="map-legend-military" data-ui-variant="stab" open="">/);
  assert.match(html, /Vojne oznake \(2\)/);
  assert.match(html, /2 ćelija · 100 km² po ćeliji/);
  assert.doesNotMatch(html.split('<details')[0], /data-ui-variant/);
  assert.doesNotMatch(renderInRouter(React.createElement(component('MapLegend'), props)), /<details/);
});

test('detalj države je u Atlasu, a detalj vojne radnje u Štabu', () => {
  const render = (military) => renderInRouter(React.createElement(component('MapDetailPanel'), { military, title: 'Naslov', label: 'Naslov', onClose() {} }));
  assert.match(render(true), /<aside[^>]*data-ui-variant="stab"/);
  assert.doesNotMatch(render(false), /data-ui-variant/);
  for (const name of ['MapUnitPanel', 'MapAirBasePanel']) assert.match(source(`components/map/${name}.jsx`), /<MapDetailPanel\s+military/);
  assert.match(source('styles/ui-variant-stab.css'), /:root \[data-ui-variant='stab'\] \{/);
  assert.match(source('styles/ui-theme-pink.css'), /:root\[data-theme='pink'\] \[data-ui-variant='stab'\] \{/);
});

test('pretraga privremeno pokriva trenutni detalj, a ne skida ga', () => {
  const view = source('components/map/MapHudLayer.jsx');
  assert.match(view, /className="map-detail-current" hidden=\{finder\.isOpen\}/);
  assert.match(source('styles/simulation-map-hud.css'), /\.map-detail-current\[hidden\] \{ display: none; \}/);
});

test('otvaranje legende, pretrage ili panela ne ulazi u scenu mape i ne mijenja veličinu platna', () => {
  const scene = source('hooks/useMapScene.js').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(scene, /isLegendVisible|isOpen|selection|finder/);
  const call = source('components/map/SimulationMapView.jsx').match(/useMapScene\(\{([\s\S]*?)\}\)/)[1];
  assert.doesNotMatch(call, /isLegendVisible|selection|finder|highlight/);
  assert.match(source('styles/simulation-map-hud.css'), /\.map-hud \{[^}]*position: absolute/);
});

test('učitavanje, greška i partija bez mape imaju svoje stanje i cilj tutorijala', () => {
  const page = source('pages/SimulationMapPage.jsx');
  assert.equal(page.match(/data-tour="page-map"/g).length, 4);
  assert.match(page, /onRetry=\{\(\) => setAttempt/);
  assert.match(page, /Nazad na Središte/);
});
