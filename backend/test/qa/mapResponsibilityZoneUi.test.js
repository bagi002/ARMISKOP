import assert from 'node:assert/strict';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { buildResponsibilityZone, canShowResponsibilityZone, describeResponsibilityZone } from '../../../frontend/src/utils/mapResponsibilityZoneUi.js';
import { paintResponsibilityZone } from '../../../frontend/src/utils/mapRenderer/responsibilityZonePainter.js';

// Prikaz zone odgovornosti na mapi (REQ-SW-1246).
const map = { cols: 8, rows: 6, landCells: Array.from({ length: 48 }, (_value, index) => index) };
const holderKeys = map.landCells.map(() => '1');
const nodes = [
  { id: 1, parentId: null, stateId: 1, type: 'holding', level: 1, name: '1. brigada', cell: null, soldiers: 2000, symbolSpec: { color: '#aa3322' } },
  { id: 2, parentId: null, stateId: 1, type: 'holding', level: 1, name: '2. brigada', cell: null, soldiers: 1000, symbolSpec: { color: '#aa3322' } },
  { id: 11, parentId: 1, stateId: 1, type: 'unit', level: 0, name: '11. bataljon', cell: 9, soldiers: 2000 },
  { id: 21, parentId: 2, stateId: 1, type: 'unit', level: 0, name: '21. bataljon', cell: 38, soldiers: 1000 },
  { id: 3, parentId: null, stateId: 1, type: 'holding', level: 0, name: 'Bataljon formacija', cell: null, soldiers: 10 }
];

test('zonu ima samo formacija iznad bataljona', () => {
  assert.equal(canShowResponsibilityZone(nodes[0]), true);
  assert.equal(canShowResponsibilityZone(nodes[2]), false);
  assert.equal(canShowResponsibilityZone(nodes[4]), false);
  assert.equal(canShowResponsibilityZone({ type: 'holding', level: null }), true);
  assert.equal(canShowResponsibilityZone(null), false);
});

test('izabrana brigada dobija zonu sa putanjom i natpisom; bataljon i grupni izbor ne', () => {
  const zone = buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes[0]] });
  assert.ok(zone.cells.includes(9) && !zone.cells.includes(38));
  assert.match(zone.path, /^M/);
  assert.equal(zone.color, '#aa3322');
  assert.equal(describeResponsibilityZone(zone), 'Zona odgovornosti: 1. brigada');
  assert.equal(buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes[2]] }), null);
  assert.equal(buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes[0], nodes[1]] }), null);
  const kfHolders = map.landCells.map(() => '2');
  const kfNodes = [
    { id: 4, parentId: null, stateId: 9, type: 'holding', level: 1, name: '1. pjesadijska brigada', cell: null, soldiers: 600, symbolSpec: { color: '#c8553d' } },
    { id: 41, parentId: 4, stateId: 9, type: 'unit', level: 0, name: '11. bataljon', cell: 9, soldiers: 600 }
  ];
  assert.equal(buildResponsibilityZone({ map, holderKeys: kfHolders, nodes: kfNodes, selectedNodes: [kfNodes[0]] }), null);
  const kfZone = buildResponsibilityZone({
    map, holderKeys: kfHolders, nodes: kfNodes, selectedNodes: [kfNodes[0]],
    states: [{ id: 9, isConfederation: true }, { id: 2, confederationId: 9 }]
  });
  assert.ok(kfZone.cells.length === map.landCells.length);
  assert.equal(describeResponsibilityZone(kfZone), 'Zona odgovornosti: 1. pjesadijska brigada');
  const other = buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes[1]] });
  assert.equal(zone.cells.length + other.cells.length, 48);
});

test('crtač zone ispunjava i ocrtava putanju, a bez zone ne crta', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, args.length])), set: (target, key, value) => { target[key] = value; return true; } });
  paintResponsibilityZone(ctx, null, 2);
  assert.equal(calls.length, 0);
  paintResponsibilityZone(ctx, { path2d: {}, color: '#aa3322' }, 2);
  assert.deepEqual(calls.filter(([key]) => key === 'fill' || key === 'stroke').map(([key]) => key), ['fill', 'stroke', 'stroke']);
  assert.match(ctx.fillStyle, /^rgba\(8, 12, 10, 0\.2\d\)$/, 'zona je blago zasjenčena');
});

test('panel izabrane jedinice prikazuje natpis zone', () => {
  const MapUnitPanel = loadFrontendModule(new URL('../../../frontend/src/components/map/MapUnitPanel.jsx', import.meta.url).pathname).default;
  const node = { ...nodes[0], armyName: 'Vojska', unitType: null, personnel: 2000, fill: 1, order: null, symbolSpec: { level: 1, color: '#aa3322', states: { reserve: false, battle: false, retreat: false, ai: false } } };
  const units = { selectedNodes: [node], commandable: [], pending: null };
  const html = renderInRouter(React.createElement(MapUnitPanel, { units, zone: { name: '1. brigada' }, onClose() {} }));
  assert.match(html, /Zona odgovornosti: 1\. brigada/);
  assert.doesNotMatch(renderInRouter(React.createElement(MapUnitPanel, { units, onClose() {} })), /Zona odgovornosti/);
});
