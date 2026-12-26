import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { FakeElement } from '../helpers/frontendFakeDom.js';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';
import { mapReturnHref, readMapContext, resolveMapReturnPath, writeMapContext } from '../../../frontend/src/utils/mapReturnContext.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const MapView = load('components/map/SimulationMapView.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const h = React.createElement;
const map = { seed: 'provjera', cols: 2, rows: 2, cellKm2: 100, landCells: [0, 1, 2, 3], holders: [1, 1, 2, 2], officials: [1, 1, 2, 2] };
const states = [{ id: 1, name: 'Alfa', color: '#678943', playerId: 1 }, { id: 2, name: 'Beta', color: '#894367', playerId: 2 }];
const unit = (id, stateId, name) => ({ id, name, stateId, cell: stateId - 1, armyId: id, armyName: `Vojska ${id}`,
  type: 'unit', level: 1, parentId: null, personnel: 120, soldiers: 80, engagedBattleId: null, fill: .66, deployment: null });
const record = { map, states, battles: [], cities: [{ id: 9, name: 'Grad Alfa', stateId: 1, cell: 0, population: 1000 }],
  units: [unit(31, 1, 'Sopstvena formacija'), unit(32, 2, 'Vidljiva tuđa formacija')], fog: { visibleCells: [0, 1] } };

function mapDom() {
  const original = { Path2D: globalThis.Path2D, ResizeObserver: globalThis.ResizeObserver, requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame, getContext: FakeElement.prototype.getContext };
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
    closePath() {}
  };
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  FakeElement.prototype.getContext = () => ({});
  return () => {
    const { getContext, ...globals } = original;
    Object.assign(globalThis, globals);
    FakeElement.prototype.getContext = getContext;
  };
}

async function openMap(t, { mode, path }) {
  const cleanup = mapDom();
  const before = globalThis.fetch;
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  localStorage.removeItem('armiskop.mapLegendVisible');
  const simulation = { id: 7, mode, states, players: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }] };
  globalThis.fetch = async (url) => new Response(JSON.stringify({ data: new URL(url).pathname.endsWith('/simulations/7')
    ? simulation : { players: simulation.players, proposals: [] } }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h('div', { className: 'map-screen ks-map-screen' },
    h(MapView, { desk: true, record, simulationId: 7 }))), { path });
  t.after(async () => {
    await view.unmount();
    cleanup();
    globalThis.fetch = before;
    localStorage.removeItem('armiskop.multiplayer.seat.7');
    localStorage.removeItem('armiskop.mapLegendVisible');
  });
  return view;
}

test('pretraga, desni inspektor i komande čuvaju platno i vraćaju fokus po Escape', async (t) => {
  const view = await openMap(t, { mode: 'single_player', path: '/simulations/7/map?selection=city-9&camera=2,3,1.4' });
  const { container } = view;
  const canvas = container.querySelector('canvas');
  const finder = findButton(container, 'Pronađi');
  assert.ok(finder);
  assert.ok(container.querySelector('.map-selection-panel'));
  const layer = container.querySelector('[aria-label="Sloj karte"]');
  await React.act(async () => {
    layer.value = 'nationalities';
    layer.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const location = new URL(findButton(container, 'Otvori grad').getAttribute('href'), 'https://armiskop.test');
  assert.equal(readMapContext(new URL(resolveMapReturnPath(location.searchParams, 7), 'https://armiskop.test').searchParams).mode, 'nationalities');
  assert.ok(container.querySelector('.map-selection-panel'));
  assert.ok(!container.querySelector('.map-float-legend'));
  await click(findButton(container, 'Legenda'));
  assert.ok(container.querySelector('.map-float-legend'));
  await click(finder);
  assert.ok(container.querySelector('.map-entity-finder'));
  assert.ok(container.querySelector('.map-detail-current').hasAttribute('hidden'));
  await press('Escape');
  assert.ok(!container.querySelector('.map-entity-finder'));
  assertSameNode(document.activeElement, finder);
  await press('Escape');
  assert.ok(!container.querySelector('.map-selection-panel'));
  assertSameNode(document.activeElement, finder);
  assertSameNode(container.querySelector('canvas'), canvas);
});

test('povratak u raspored nosi kameru i vidljivu jedinicu, a magla ne otvara nestalu jedinicu', async (t) => {
  const view = await openMap(t, { mode: 'multiplayer', path: '/simulations/7/map?selection=unit-31&mapMode=nationalities&camera=2,3,1.4' });
  const { container } = view;
  assert.match(container.querySelector('.map-unit-panel').textContent, /Sopstvena formacija/);
  assert.match(container.querySelector('.ks-map-fog').textContent, /Magla rata/);
  const link = findButton(container, 'Otvori u rasporedu vojske');
  const href = new URL(link.getAttribute('href'), 'https://armiskop.test');
  const back = resolveMapReturnPath(href.searchParams, 7);
  const context = readMapContext(new URL(back, 'https://armiskop.test').searchParams);
  assert.deepEqual(context.selection, { kind: 'unit', id: '31' });
  assert.deepEqual(context.camera, { cx: 2, cy: 3, zoomRatio: 1.4 });
  assert.equal(context.mode, 'nationalities');
  await click(findButton(container, 'Jedinice'));
  assert.ok(!container.querySelector('.map-unit-panel'));
});

test('MP inspektor prikazuje samo vidljivu jedinicu i poštuje prava komande', async (t) => {
  const view = await openMap(t, { mode: 'multiplayer', path: '/simulations/7/map?selection=unit-32' });
  const { container } = view;
  assert.match(container.querySelector('.map-unit-panel').textContent, /Tuđa jedinica: naređenja daje njen vlasnik/);
  assert.ok(!findButton(container, 'Otvori u rasporedu vojske'));
  assert.ok(!container.querySelector('.map-unit-orders'));
});

test('nepostojeći predmet nema inspektor, a povratak iz bitke može nositi samo kameru', async (t) => {
  const view = await openMap(t, { mode: 'multiplayer', path: '/simulations/7/map?selection=unit-99&camera=2,3,1.4' });
  assert.ok(!view.container.querySelector('.map-detail'));
  const context = writeMapContext(new URLSearchParams(), { selection: null, keepView: true,
    view: { mode: 'nationalities', areCitiesVisible: true, areUnitsVisible: true }, camera: { cx: 2, cy: 3, zoomRatio: 1.4 } });
  const back = mapReturnHref(7, context);
  assert.equal(resolveMapReturnPath(new URLSearchParams({ from: back }), 7), back);
});
