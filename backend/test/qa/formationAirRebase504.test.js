import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContextMenuItems, resolveMenuStateIds } from '../../../frontend/src/utils/mapContextMenuUi.js';
import { resolveAirComposition, summarizeAirSelection } from '../../../frontend/src/utils/mapAirSelectionUi.js';
import { pickMovers } from '../../src/repositories/movement/orderGroupLoader.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1000..1002 (Issue #504): formacija sa avijacijom se rebazira kao jedinica avijacije.
const unit = (id, parentId, isBaseBound, cell = 5) => ({ id, parentId, type: 'unit', isBaseBound, cell });
const holding = (id, parentId = null) => ({ id, parentId, type: 'holding', isBaseBound: false, cell: null });
const NODES = [
  holding(1), holding(2, 1), unit(3, 2, true), unit(4, 2, true), unit(5, 1, true), unit(6, 1, false, null),
  holding(10), unit(11, 10, true), unit(12, 10, false),
  holding(20), unit(21, 20, false),
  holding(30)
];
const byId = (id) => NODES.find((node) => node.id === id);
const ownStateIds = new Set([1]);
const ownCity = { kind: 'city', city: { id: 7, stateId: 1, cell: 40 } };
const ownAirBase = { kind: 'airBase', airBase: { id: 8, stateId: 1, cell: 41 } };
const keys = (options) => buildContextMenuItems({ ownStateIds, ...options }).map((item) => item.key);

test('sastav formacije po avijaciji gleda sve njene jedinice na mapi, i u podformacijama', () => {
  assert.equal(resolveAirComposition(NODES, byId(1)), 'air');
  assert.equal(resolveAirComposition(NODES, byId(10)), 'mixed');
  assert.equal(resolveAirComposition(NODES, byId(20)), 'ground');
  assert.equal(resolveAirComposition(NODES, byId(30)), 'ground');
  assert.equal(resolveAirComposition(NODES, byId(3)), 'air');
  assert.equal(resolveAirComposition(NODES, byId(12)), 'ground');
});

test('vazduhoplovna brigada je izbor samo od avijacije, mjesovita formacija ima avijaciju', () => {
  assert.deepEqual(summarizeAirSelection(NODES, [byId(1)]), { isAirOnly: true, hasAir: true });
  assert.deepEqual(summarizeAirSelection(NODES, [byId(1), byId(5)]), { isAirOnly: true, hasAir: true });
  assert.deepEqual(summarizeAirSelection(NODES, [byId(10)]), { isAirOnly: false, hasAir: true });
  assert.deepEqual(summarizeAirSelection(NODES, [byId(1), byId(20)]), { isAirOnly: false, hasAir: true });
  assert.deepEqual(summarizeAirSelection(NODES, [byId(20)]), { isAirOnly: false, hasAir: false });
  assert.deepEqual(summarizeAirSelection(NODES, []), { isAirOnly: false, hasAir: false });
});

test('desni klik na svoj grad: brigada avijacije dobija "Rebaziraj ovdje", mjesovita formacija i kopnene stavke', () => {
  const air = summarizeAirSelection(NODES, [byId(1)]);
  assert.deepEqual(keys({ target: ownCity, airborneOnly: air.isAirOnly, hasAir: air.hasAir }), ['rebase-city']);
  const mixed = summarizeAirSelection(NODES, [byId(10)]);
  const items = buildContextMenuItems({ target: ownCity, ownStateIds, airborneOnly: mixed.isAirOnly, hasAir: mixed.hasAir });
  assert.deepEqual(items.map((item) => item.key), ['move', 'rebase-air-city']);
  assert.equal(items[1].label, 'Rebaziraj avijaciju ovdje');
  assert.deepEqual(items[1].payload, { type: 'rebase', targetCityId: 7 });
  assert.deepEqual(keys({ target: ownCity, hasAir: false }), ['move']);
});

test('vazduhoplovna baza nudi rebaziranje samo izboru sa avijacijom', () => {
  assert.deepEqual(keys({ target: ownAirBase, airborneOnly: true, hasAir: true }), ['rebase-base']);
  assert.deepEqual(keys({ target: ownAirBase, hasAir: true }), ['rebase']);
  assert.deepEqual(keys({ target: ownAirBase, hasAir: false }), []);
});

test('rebaziranje formacije pomjera samo njenu avijaciju; kopnene jedinice ostaju', () => {
  const rows = [{ id: 1, unit_type: 'aviation' }, { id: 2, unit_type: 'helicopter' }, { id: 3, unit_type: 'infantry' }];
  assert.deepEqual(pickMovers('rebase', rows).map((row) => row.id), [1, 2]);
  assert.deepEqual(pickMovers('move', rows).map((row) => row.id), [3]);
  assert.throws(() => pickMovers('rebase', [rows[2]]), /Premjesti u bazu/);
});

test('panel formacije: brigada avijacije ima naredjenja avijacije, mjesovita i "Rebaziraj avijaciju"', () => {
  const Panel = loadFrontendModule(new URL('../../../frontend/src/components/map/MapUnitPanel.jsx', import.meta.url).pathname).default;
  const node = {
    id: 1, armyId: 2, armyName: 'Vojska', name: 'Brigada', type: 'holding', unitType: null, soldiers: 0, personnel: 0, fill: null,
    zone: 'active', order: null, symbolSpec: { unitType: null, dominantTypes: [], level: 'brigade', color: '#334455', states: {} }
  };
  const render = (flags) => renderInRouter(React.createElement(Panel, {
    units: { selectedNodes: [node], commandable: [node], pending: null, isBusy: false, isReserveOnly: false, ...flags }, onClose() {}
  }));
  const air = render({ isAirOnly: true, hasAir: true });
  assert.match(air, />Premjesti u bazu</);
  assert.doesNotMatch(air, />Kreni</);
  const mixed = render({ isAirOnly: false, hasAir: true });
  assert.match(mixed, />Kreni</);
  assert.match(mixed, />Rebaziraj avijaciju</);
  assert.doesNotMatch(render({ isAirOnly: false, hasAir: false }), /Rebaziraj avijaciju/);
});

// Issue #843 (REQ-SW-1341): u konfederaciji gradovi pripadaju članicama, pa meni mora uključiti sve članice.
test('konfederacija: desni klik na grad članice nudi "Rebaziraj ovdje" za avijaciju i holding grupu', () => {
  const states = [
    { id: 1270, confederationId: null },
    { id: 1272, confederationId: 1270 },
    { id: 1274, confederationId: 1270 },
    { id: 1277, confederationId: null }
  ];
  const commandable = [{ id: 3084, stateId: 1270 }];
  const menuStateIds = resolveMenuStateIds({ states, ownStateIds: new Set([1270]), commandable });
  assert.deepEqual([...menuStateIds].sort((a, b) => a - b), [1270, 1272, 1274]);
  const memberCity = { kind: 'city', city: { id: 50, stateId: 1272, cell: 99 } };
  const foreignCity = { kind: 'city', city: { id: 60, stateId: 1277, cell: 100 } };
  const airItems = buildContextMenuItems({ target: memberCity, ownStateIds: menuStateIds, airborneOnly: true, hasAir: true });
  assert.deepEqual(airItems.map((item) => [item.key, item.label]), [['rebase-city', 'Rebaziraj ovdje']]);
  const mixedItems = buildContextMenuItems({ target: memberCity, ownStateIds: menuStateIds, airborneOnly: false, hasAir: true });
  assert.deepEqual(mixedItems.map((item) => item.key), ['move', 'rebase-air-city']);
  const foreignItems = buildContextMenuItems({ target: foreignCity, ownStateIds: menuStateIds, airborneOnly: true, hasAir: true });
  assert.deepEqual(foreignItems, []);
});
