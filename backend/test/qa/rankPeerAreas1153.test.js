import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// Dok se crta prostor formacije, vide se zadati prostori istog ranga, i u RV i PVO (REQ-SW-1515, #1153).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildTerritoryBase, listRankPeers } = load('utils/armyTerritoryUi.js');
const { NEUTRAL_COLOR, listPeerAreas } = load('utils/armyAreaUi.js');

const map = { cols: 16, rows: 10, landCells: Array.from({ length: 160 }, (_value, index) => index) };
const holderKeys = map.landCells.map(() => '1');
const holding = (id, parentId, level, unitType) => ({ id, parentId, stateId: 1, type: 'holding', level, unitType, cell: null, soldiers: 0, personnel: 120 });
const unit = (id, parentId, cell, unitType) => ({ id, parentId, stateId: 1, type: 'unit', level: 0, unitType, cell, soldiers: 0, personnel: 60 });
const baseOf = (nodes) => buildTerritoryBase({ map, holderKeys, nodes, visibleIds: new Set(nodes.map((node) => node.id)) });

test('vazduhoplovna divizija vidi druge divizije avijacije, a ne pukove ni PVO', () => {
  const base = baseOf([
    holding(1, null, 2, 'aviation'), holding(11, 1, 1, 'aviation'), unit(111, 11, 17, 'aviation'),
    holding(2, null, 2, 'aviation'), holding(21, 2, 1, 'aviation'), unit(211, 21, 100, 'aviation'),
    holding(3, null, 2, 'air_defense'), holding(31, 3, 1, 'air_defense'), unit(311, 31, 140, 'air_defense')
  ]);
  assert.deepEqual(listRankPeers(base, 1), [2]);
  assert.deepEqual(listRankPeers(base, 11), [21]);
  assert.deepEqual(listRankPeers(base, 111), [], 'jedinica nema svoj rang formacije');
});

test('kopnene brigade istog ranga se vide bez obzira na diviziju', () => {
  const base = baseOf([
    holding(1, null, 2, 'infantry'), holding(11, 1, 1, 'infantry'), unit(111, 11, 17, 'infantry'), holding(12, 1, 1, 'armored'), unit(121, 12, 40, 'armored'),
    holding(2, null, 2, 'infantry'), holding(21, 2, 1, 'infantry'), unit(211, 21, 100, 'infantry')
  ]);
  assert.deepEqual(listRankPeers(base, 11).sort(), [12, 21]);
});

test('prikazuje se svaki zadati prostor, sa nazivom, bojom i mjestom za natpis; bez zadatog prostora nema obrisa', () => {
  const area = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const rows = [{ id: 1, name: '1. VD', group: { mapArea: area } }, { id: 2, name: '2. VD', group: { mapArea: area } }, { id: 3, name: '3. VD', group: { mapArea: null } }, { id: 4, name: '4. VD', group: { mapArea: area } }];
  const found = listPeerAreas({ rows, peerIds: [2, 3, 4], map, positions: null, colorById: new Map([[2, '#fff']]) });
  assert.deepEqual(found, [
    { id: 2, name: '2. VD', label: { x: 5, y: 5 }, points: area, color: '#fff' },
    { id: 4, name: '4. VD', label: { x: 5, y: 5 }, points: area, color: NEUTRAL_COLOR }
  ]);
});
