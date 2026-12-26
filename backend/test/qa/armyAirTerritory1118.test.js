import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { buildResponsibilityZone, canShowResponsibilityZone } from '../../../frontend/src/utils/mapResponsibilityZoneUi.js';

// Karta RV i PVO pokazuje prostor svake jedinice, i one bez formacije (REQ-SW-1497, #1118).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { buildTerritoryBase, describeTerritory, resolveSelectionDomain } = load('utils/armyTerritoryUi.js');
const { buildMapAreas, sizeOfArea } = load('utils/armyMapAreasUi.js');
const FormationLevelTools = load('components/army/formations/FormationLevelTools.jsx').default;
const FormationListRow = load('components/army/task/FormationListRow.jsx').default;

const map = { cols: 16, rows: 10, landCells: Array.from({ length: 160 }, (_value, index) => index) };
const holderKeys = map.landCells.map(() => '1');
const holding = (id, parentId, level, unitType) => ({ id, parentId, stateId: 1, type: 'holding', level, unitType, cell: null, soldiers: 0, personnel: 120 });
const unit = (id, parentId, cell, unitType) => ({ id, parentId, stateId: 1, type: 'unit', level: 0, unitType, cell, soldiers: 0, personnel: 60 });
// Vazduhoplovna divizija (3) sa dva puka i eskadrilom pod divizijom (34), eskadrila na vrhu (39) i tri PVO bataljona po gradovima.
const squadrons = [
  holding(3, null, 2, 'aviation'), holding(31, 3, 1, 'aviation'), holding(32, 3, 1, 'helicopter'), unit(34, 3, 75, 'aviation'), unit(39, null, 150, 'aviation'),
  unit(311, 31, 17, 'aviation'), unit(312, 31, 20, 'aviation'), unit(321, 32, 28, 'helicopter'), unit(322, 32, 45, 'helicopter')
];
const defenses = [unit(41, null, 18, 'air_defense'), unit(42, null, 77, 'air_defense'), unit(43, null, 140, 'air_defense')];
const nodes = [...squadrons, ...defenses];
const baseOf = (list) => buildTerritoryBase({ map, holderKeys, nodes: list, visibleIds: new Set(list.map((node) => node.id)) });
const idsIn = (territory) => territory.areas.map((area) => area.id);
const assertPartition = (territory) => {
  const cells = territory.areas.flatMap((area) => area.cells);
  assert.equal(new Set(cells).size, cells.length, 'prostori se ne preklapaju');
  assert.equal(cells.length, map.landCells.length, 'nema nepokrivene teritorije');
};

test('PVO bataljoni bez brigade dijele teritoriju i svako ima svoju boju', () => {
  const territory = describeTerritory(baseOf(nodes), { level: 1, domain: 'air_defense' });
  assert.deepEqual(idsIn(territory), [41, 42, 43]);
  assertPartition(territory);
  assert.equal(new Set(territory.areas.map((area) => area.color)).size, 3);
  assert.deepEqual(territory.loose, [], 'nijedna jedinica RV i PVO nije bez prostora');
  assert.deepEqual(territory.domains.map(({ key, count }) => [key, count]), [['air', 4], ['air_defense', 3]]);
  assert.ok(sizeOfArea(territory, 42, 100) > 0);
});

test('eskadrila pored pukova ima svoj dio, a na nivou divizija je u prostoru svoje divizije', () => {
  const base = baseOf(nodes);
  const regiments = describeTerritory(base, { level: 1, domain: 'air' });
  assert.deepEqual(idsIn(regiments), [31, 32, 34, 39]);
  assertPartition(regiments);
  const divisions = describeTerritory(base, { level: 2, domain: 'air' });
  assert.deepEqual(idsIn(divisions), [3, 39]);
  assertPartition(divisions);
  assert.equal(divisions.areaByUnit.get(34), 3);
  assert.deepEqual(base.levels.map((level) => level.label), ['Pukovi i brigade', 'Divizije']);
});

test('vojska samo sa PVO bataljonima nema nivoe, ali ima prostor', () => {
  const base = baseOf(defenses);
  assert.deepEqual(base.levels, []);
  const territory = describeTerritory(base, { level: 1, domain: null });
  assert.equal(territory.level, null);
  assert.deepEqual(idsIn(territory), [41, 42, 43]);
  assertPartition(territory);
});

test('izbor jedinice prebacuje kartu na njen rod i ističe njen prostor', () => {
  const base = baseOf([...nodes, holding(5, null, 1, 'air_defense'), unit(51, 5, 100, 'air_defense')]);
  assert.equal(resolveSelectionDomain(base, new Set([51])), 'air_defense');
  assert.equal(resolveSelectionDomain(base, new Set([41, 51])), 'air_defense');
  assert.equal(resolveSelectionDomain(base, new Set([311])), 'air');
  assert.equal(resolveSelectionDomain(base, new Set([311, 41])), null);
  assert.equal(resolveSelectionDomain(base, new Set()), null);
  const territory = describeTerritory(base, { level: 1, domain: 'air_defense' });
  const selectedBy = (id) => buildMapAreas({ territory, highlighted: new Set([id]), nameById: new Map() }).filter((area) => area.isSelected).map((area) => area.id);
  assert.deepEqual(selectedBy(51), [5], 'jedinica ističe prostor svoje brigade');
  assert.deepEqual(selectedBy(41), [41], 'jedinica bez brigade ističe svoj');
});

test('kopneni bataljon pored brigade i dalje nema svoj prostor (#665)', () => {
  const ground = [holding(1, null, 1, 'infantry'), unit(11, 1, 30, 'infantry'), unit(19, null, 120, 'infantry')];
  const territory = describeTerritory(baseOf(ground), { level: 1, domain: 'ground' });
  assert.deepEqual(idsIn(territory), [1]);
  assert.deepEqual(territory.loose, [19]);
});

test('glavna mapa za jedinicu RV i PVO bez formacije crta isti prostor kao karta vojske', () => {
  const zone = buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes.find((node) => node.id === 42)] });
  const area = describeTerritory(baseOf(nodes), { level: 1, domain: 'air_defense' }).areas.find(({ id }) => id === 42);
  assert.deepEqual([...zone.cells].sort((a, b) => a - b), [...area.cells].sort((a, b) => a - b));
  assert.equal(canShowResponsibilityZone(unit(311, 31, 17, 'aviation')), false, 'eskadrila u puku nema svoju zonu');
  assert.equal(canShowResponsibilityZone(unit(19, null, 17, 'infantry')), false);
});

test('alatka nudi rod sa brojem prostora i kada nema nivoa, a spisak pokazuje boju jedinice', () => {
  const tools = (list) => renderInRouter(React.createElement(FormationLevelTools, {
    formations: { selection: { replace() {} }, territoryView: {} }, territory: describeTerritory(baseOf(list), { level: 1, domain: 'air' })
  }));
  assert.match(tools([...defenses, unit(39, null, 150, 'aviation')]).replace(/<[^>]+>/g, ' '), /Prostor\s+Avijacija\s+1\s+PVO\s+3/);
  assert.equal(tools(defenses), '', 'jedan rod bez nivoa nema šta da se bira');
  const drag = { resolveTargetClass: () => '', getTargetProps: () => ({}), getSourceProps: () => ({}) };
  const row = renderInRouter(React.createElement(FormationListRow, {
    row: { id: 9, name: 'RV i PVO', unitCount: 1, range: null }, entry: { members: [{ id: 41, name: '1. bataljon PVO', city: 'Atina', km: 0 }], far: 0 },
    isOpen: true, unitColors: new Map([[41, '#5fd3f3']]), matches: null, drag, index: { groupsById: new Map() }, roots: [], selectedIds: new Set()
  }));
  assert.match(row, /background:#5fd3f3[^>]*><\/span>1\. bataljon PVO/);
});

test('spisak uz kartu navodi i PVO bataljon bez brigade, sa bojom i gradom, a pretraga ga filtrira', () => {
  const FormationListTask = load('components/army/task/FormationListTask.jsx').default;
  const territory = describeTerritory(baseOf(nodes), { level: 1, domain: 'air_defense' });
  const rowOf = (node) => ({ id: node.id, kind: node.type === 'unit' ? 'unit' : 'formation', name: `Grupa ${node.id}`, depth: 1, parentId: node.parentId ?? 9, city: node.type === 'unit' ? `Grad ${node.id}` : '', unitCount: 2, range: 10, color: territory.colorById.get(node.id) });
  const branchRows = nodes.map(rowOf);
  const layout = [31, 32].map((id) => ({ id, members: branchRows.filter((row) => row.parentId === id).map((row) => ({ id: row.id, name: row.name, city: row.city, km: 1 })), far: 0 }));
  const list = (matched) => renderInRouter(React.createElement(FormationListTask, {
    reorganization: { modes: [] }, onMove() {}, isSaving: false, simulationId: 1,
    work: { panelRef: null, formations: {
      branchRows, layout, matched, territory, index: { groupsById: new Map() }, positions: {}, fieldReturn: [], counts: {}, view: { search: '', filter: 'all' }, mapUnits: {},
      summary: { roots: [] }, selection: { selectedIds: new Set() }, visibleRows: branchRows.filter((row) => row.kind === 'formation')
    } }
  })).replace(/<[^>]+>/g, ' ');
  const all = list(null);
  [39, 41, 42, 43].forEach((id) => assert.match(all, new RegExp(`Grupa ${id}\\s+Grad ${id}`)));
  assert.doesNotMatch(all, /Grupa 311/, 'eskadrila u puku je unutar svoje formacije');
  const found = list(new Set([42]));
  assert.match(found, /Grupa 42/);
  assert.doesNotMatch(found, /Grupa 41/);
});
