import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { FakeElement } from '../helpers/frontendFakeDom.js';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import {
  countHiddenUnits, describeHiddenUnits, filterNodesByBranch, normalizeMapBranch, splitToShownRoots
} from '../../../frontend/src/utils/mapBranchFilterUi.js';
import { mapReturnHref, readMapContext, writeMapContext } from '../../../frontend/src/utils/mapReturnContext.js';

// REQ-SW-1418: vid na mapi zavisi od tipa jedinice, a ne od formacije.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const h = React.createElement;
const unit = (id, unitType, parentId, cell = 0, stateId = 1) => ({ id, name: `Jedinica ${id}`, stateId, cell, armyId: stateId, armyName: 'Vojska', type: 'unit',
  unitType, level: 1, parentId, personnel: 100, soldiers: 80, engagedBattleId: null, fill: 0.5, deployment: null, order: null });
const group = (id, parentId = null) => ({ ...unit(id, 'infantry', parentId, null), name: `Formacija ${id}`, type: 'holding', level: 3 });
// Kopnena brigada (1) sa pješadijom i PVO bataljonom, divizija (10) iznad nje, čista avijacija (2) i tuđa PVO jedinica (40).
const NODES = [group(10), group(1, 10), unit(11, 'infantry', 1), unit(12, 'air_defense', 1), unit(13, 'artillery', 10, 1), group(2), unit(21, 'aviation', 2, 1),
  unit(40, 'air_defense', null, 3, 2), unit(41, 'tank', null, 3, 2)];
const ids = (nodes) => nodes.map((node) => node.id).sort((a, b) => a - b);

test('vid se bira po tipu jedinice, a formacija ostaje dok ima bar jednu prikazanu jedinicu', () => {
  assert.equal(filterNodesByBranch(NODES, 'all'), NODES, 'bez filtera nema novog spiska');
  assert.deepEqual(ids(filterNodesByBranch(NODES, 'air')), [1, 2, 10, 12, 21, 40]);
  assert.deepEqual(ids(filterNodesByBranch(NODES, 'ground')), [1, 10, 11, 13, 41]);
  assert.equal(normalizeMapBranch('nepoznato'), 'all');
});

test('naređenje formaciji sa skrivenim jedinicama ide samo prikazanim dijelovima', () => {
  const air = filterNodesByBranch(NODES, 'air');
  const byId = new Map(NODES.map((node) => [node.id, node]));
  assert.deepEqual(ids(splitToShownRoots(NODES, air, [byId.get(10)])), [12]);
  assert.deepEqual(ids(splitToShownRoots(NODES, air, [byId.get(2)])), [2], 'cijela prikazana formacija ide zajedno');
  assert.deepEqual(ids(splitToShownRoots(NODES, NODES, [byId.get(10)])), [10]);
  assert.equal(countHiddenUnits(NODES, air, [10]), 2);
  assert.equal(countHiddenUnits(NODES, NODES, [10]), 0);
  assert.match(describeHiddenUnits(2), /^2 jedinice drugog vida su skrivene\./);
  assert.match(describeHiddenUnits(12), /^12 jedinica drugog vida je skriveno\./);
  assert.equal(describeHiddenUnits(0), '');
});

test('izbor vida stoji u povratnoj adresi mape', () => {
  const view = { mode: 'states', areCitiesVisible: true, areUnitsVisible: true, unitBranch: 'air' };
  const context = writeMapContext(new URLSearchParams(), { selection: { key: 'unit-12' }, view, camera: { cx: 1, cy: 2, zoomRatio: 1 } });
  const back = new URL(mapReturnHref(7, context), 'https://armiskop.test');
  assert.equal(readMapContext(back.searchParams).unitBranch, 'air');
  assert.equal(readMapContext(new URLSearchParams('mapBranch=x')).unitBranch, 'all');
  assert.equal(writeMapContext(new URLSearchParams('mapBranch=air'), { selection: { key: 'unit-12' }, view: { ...view, unitBranch: 'all' } }).has('mapBranch'), false);
});

function prepareCanvas() {
  const original = { Path2D: globalThis.Path2D, ResizeObserver: globalThis.ResizeObserver, requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame };
  const { getContext } = FakeElement.prototype;
  Object.assign(globalThis, { Path2D: class { moveTo() {} lineTo() {} closePath() {} }, ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} });
  FakeElement.prototype.getContext = () => ({});
  return () => { Object.assign(globalThis, original); FakeElement.prototype.getContext = getContext; };
}

async function openMap(t, path) {
  const restoreCanvas = prepareCanvas();
  const before = globalThis.fetch;
  const states = [{ id: 1, name: 'Alfa', color: '#678943', playerId: 1 }, { id: 2, name: 'Beta', color: '#894367', playerId: null }];
  const record = { states, battles: [], cities: [], units: NODES,
    map: { seed: 'vid', cols: 2, rows: 2, cellKm2: 100, landCells: [0, 1, 2, 3], holders: [1, 1, 1, 2], officials: [1, 1, 1, 2] } };
  const simulation = { id: 7, mode: 'single_player', states, players: [{ id: 1, name: 'Ana' }] };
  const requests = [];
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  globalThis.fetch = async (url, init = {}) => {
    const { pathname } = new URL(url);
    if (init.method === 'POST') requests.push(pathname);
    return new Response(JSON.stringify({ data: pathname.endsWith('/simulations/7') ? simulation : { players: simulation.players, proposals: [], units: NODES } }));
  };
  const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
  const MapView = load('components/map/SimulationMapView.jsx').default;
  const view = await mount(h(MultiplayerProvider, { simulationId: 7 }, h('div', { className: 'map-screen ks-map-screen' },
    h(MapView, { desk: true, record, simulationId: 7 }))), { path });
  t.after(async () => {
    await view.unmount();
    restoreCanvas();
    globalThis.fetch = before;
    localStorage.removeItem('armiskop.multiplayer.seat.7');
  });
  return { ...view, requests };
}

const pressed = (container, name) => findButton(container, name).getAttribute('aria-pressed');

test('filter skida izbor sakrivene jedinice i ne vraća ga kad se prikaz vrati na Sve', async (t) => {
  const { container } = await openMap(t, '/simulations/7/map?selection=unit-11');
  assert.match(container.querySelector('.map-unit-panel').textContent, /Jedinica 11/);
  assert.equal(pressed(container, 'Sve'), 'true');
  await click(findButton(container, 'RV i PVO'));
  assert.equal(pressed(container, 'RV i PVO'), 'true');
  assert.ok(!container.querySelector('.map-unit-panel'));
  await click(findButton(container, 'Sve'));
  assert.ok(!container.querySelector('.map-unit-panel'));
});

test('formacija sa skrivenim jedinicama to kaže, a „Stani“ dobija samo prikazana jedinica', async (t) => {
  const { container, requests } = await openMap(t, '/simulations/7/map?selection=unit-1&mapBranch=air');
  assert.equal(pressed(container, 'RV i PVO'), 'true', 'povratak vraća isti vid');
  assert.match(container.querySelector('.map-unit-panel').textContent, /1 jedinica drugog vida je skrivena/);
  const hold = [...container.querySelectorAll('button')].find((button) => /^(Drži|Stani|Čekaj|Zadrži)/.test(button.textContent.trim()));
  assert.ok(hold, [...container.querySelectorAll('.map-unit-panel button')].map((button) => button.textContent).join(' | '));
  await click(hold);
  assert.equal(requests.length, 1);
  assert.match(requests[0], /\/12\//);
});

test('kad su jedinice isključene, izbor vida čeka', async (t) => {
  const { container } = await openMap(t, '/simulations/7/map');
  await click(findButton(container, 'Jedinice'));
  assert.ok(findButton(container, 'KoV').hasAttribute('disabled') || findButton(container, 'KoV').disabled);
});
