import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { buildResponsibilityZone } from '../../../frontend/src/utils/mapResponsibilityZoneUi.js';

// Karta vojske pokazuje stvarni prostor brigada, divizija ili armija (REQ-SW-1432, Issue #1020).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { applyLayoutToNodes, buildTerritoryBase, describeTerritory, resolveSelectionDomain } = load('utils/armyTerritoryUi.js');
const { hideStateLabels, pickShownUnits, resolveAreaAt, sizeOfArea } = load('utils/armyMapAreasUi.js');
const { createFormationAreasUnderlay } = load('utils/mapRenderer/formationAreasPainter.js');
const { createMoveArrowsOverlay } = load('utils/mapRenderer/moveArrowsOverlay.js');

const map = { cols: 16, rows: 10, landCells: Array.from({ length: 160 }, (_value, index) => index) };
const holderKeys = map.landCells.map(() => '1');
const holding = (id, parentId, level, extra = {}) => ({ id, parentId, stateId: 1, type: 'holding', level, name: `${id}. formacija`, cell: null, soldiers: 900, ...extra });
const unit = (id, parentId, cell, extra = {}) => ({ id, parentId, stateId: 1, type: 'unit', level: 0, unitType: 'infantry', name: `${id}. bataljon`, cell, soldiers: 300, ...extra });
// Dvije divizije (1, 2), četiri brigade, bataljon pod divizijom (19) i bataljon na vrhu vojske (99).
const nodes = [
  holding(1, null, 2), holding(2, null, 2),
  holding(11, 1, 1), holding(12, 1, 1), holding(21, 2, 1), holding(22, 2, 1),
  unit(111, 11, 17), unit(112, 11, 20), unit(121, 12, 120), unit(122, 12, 134),
  unit(211, 21, 28), unit(212, 21, 45), unit(221, 22, 140), unit(222, 22, 126),
  unit(19, 1, 66), unit(99, null, 90)
];
const airNodes = [
  holding(5, null, 1, { unitType: 'aviation' }), unit(51, 5, 40, { unitType: 'aviation' }), unit(52, 5, 100, { unitType: 'aviation' }),
  holding(6, null, 1, { unitType: 'air_defense' }), unit(61, 6, 75, { unitType: 'air_defense' })
];
const idsOf = (list) => new Set(list.map((node) => node.id));
const baseOf = (list, extra = {}) => buildTerritoryBase({ map, holderKeys, nodes: list, visibleIds: idsOf(list), ...extra });
const cellsById = (territory) => Object.fromEntries(territory.areas.map((area) => [area.id, [...area.cells].sort((a, b) => a - b)]));
const assertPartition = (territory) => {
  const cells = territory.areas.flatMap((area) => area.cells);
  assert.equal(new Set(cells).size, cells.length, 'prostori se ne preklapaju');
  assert.equal(cells.length, map.landCells.length, 'nema ničije teritorije');
};

test('prostor svake formacije je isti kao na glavnoj mapi, a nivo dijeli cijelu teritoriju', () => {
  const base = baseOf(nodes);
  [[1, [11, 12, 21, 22]], [2, [1, 2]]].forEach(([level, ids]) => {
    const territory = describeTerritory(base, { level, domain: 'ground' });
    assert.deepEqual(territory.areas.map((area) => area.id), ids);
    assertPartition(territory);
    const byId = cellsById(territory);
    ids.forEach((id) => {
      const zone = buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes: [nodes.find((node) => node.id === id)] });
      assert.deepEqual(byId[id], [...zone.cells].sort((a, b) => a - b), `formacija ${id}`);
    });
  });
  assert.equal(baseOf(nodes, { map: null }), null);
  assert.equal(baseOf([]), null, 'vojska bez jedinica nema prostor');
});

test('nude se samo nivoi koje vojska ima, a izbor divizije otvara njene brigade', () => {
  const base = baseOf(nodes);
  assert.deepEqual(base.levels.map((level) => level.label), ['Brigade', 'Divizije']);
  assert.equal(describeTerritory(base, { level: 3, domain: 'ground' }).level, 2, 'bez armija se vide divizije');
  const open = describeTerritory(base, { level: 2, domain: 'ground', focusId: 1 });
  assert.deepEqual(open.areas.map((area) => [area.id, area.isFocused]), [[11, true], [12, true], [2, false]]);
  assertPartition(open);
  assert.deepEqual([...open.focus.cells].sort((a, b) => a - b), cellsById(describeTerritory(base, { level: 2, domain: 'ground' }))[1]);
  assert.equal(describeTerritory(base, { level: 1, domain: 'ground', focusId: 11 }).focus, null, 'brigada se već vidi kao prostor');
});

test('bataljoni van formacija izabranog nivoa su izdvojeni', () => {
  const base = baseOf(nodes);
  const brigades = describeTerritory(base, { level: 1, domain: 'ground' });
  assert.deepEqual(brigades.loose, [19, 99]);
  assert.equal(brigades.areaByUnit.get(111), 11);
  const divisions = describeTerritory(base, { level: 2, domain: 'ground' });
  assert.deepEqual(divisions.loose, [99]);
  assert.equal(divisions.areaByUnit.get(19), 1);
});

test('susjedi nemaju istu boju, a boja ne zavisi od izbora', () => {
  const base = baseOf(nodes);
  const colors = (options) => Object.fromEntries(describeTerritory(base, { domain: 'ground', ...options }).areas.map((area) => [area.id, area.color]));
  const brigades = colors({ level: 1 });
  assert.equal(new Set(Object.values(brigades)).size, 4);
  const opened = colors({ level: 2, focusId: 1 });
  assert.equal(opened[11], brigades[11]);
  assert.equal(opened[12], brigades[12]);
});

test('avijacija i PVO se ne miješaju sa kopnom niti međusobno', () => {
  const base = baseOf([...nodes, ...airNodes]);
  assert.deepEqual(base.domains.map((domain) => domain.key), ['ground', 'air', 'air_defense']);
  const shownIn = (domain) => describeTerritory(base, { level: 1, domain });
  assert.deepEqual(shownIn('air').areas.map((area) => area.id), [5]);
  assert.deepEqual(shownIn('air_defense').areas.map((area) => area.id), [6]);
  assert.deepEqual(shownIn('ground').areas.map((area) => area.id), [11, 12, 21, 22]);
  ['ground', 'air', 'air_defense'].forEach((domain) => assertPartition(shownIn(domain)));
  assert.equal(resolveSelectionDomain(base, [6]), 'air_defense');
  assert.equal(resolveSelectionDomain(base, [6, 111]), null, 'miješan izbor ne mijenja rod prikaza');
});

test('vojska konfederacije drži teritoriju članica', () => {
  const holders = map.landCells.map((cell) => (cell < 80 ? '2' : '3'));
  const own = nodes.map((node) => ({ ...node, stateId: 9 }));
  const states = [{ id: 9, isConfederation: true }, { id: 2, confederationId: 9 }, { id: 3, confederationId: 9 }];
  assertPartition(describeTerritory(baseOf(own, { holderKeys: holders, states }), { level: 2, domain: 'ground' }));
});

test('„Poslije“ računa prostor iz novog sastava', () => {
  const layout = [
    { id: 11, members: [{ id: 111 }] }, { id: 21, members: [{ id: 112 }, { id: 211 }, { id: 212 }] }
  ];
  const after = applyLayoutToNodes(nodes, layout, { toMap: () => [0, 0] }, map);
  assert.equal(after.find((node) => node.id === 112).parentId, 21);
  assert.equal(after.find((node) => node.id === 21).soldiers, 900);
  assert.equal(after.find((node) => node.id === 11).soldiers, 300);
  assert.equal(nodes.find((node) => node.id === 112).parentId, 11, 'sadašnje stanje se ne mijenja');
});

test('klik na teritoriju bira formaciju, a država ispod nje ustupa mjesto nazivima formacija', () => {
  const territory = describeTerritory(baseOf(nodes), { level: 1, domain: 'ground' });
  assert.equal(resolveAreaAt(territory, { kind: 'state', cell: 17 }), 11);
  assert.equal(resolveAreaAt(territory, { kind: 'city', city: { cell: 140 } }), 22);
  assert.equal(resolveAreaAt(territory, null), null);
  assert.equal(resolveAreaAt(territory, { kind: 'state', cell: 9999 }), null, 'tuđa zemlja nema formaciju');
  assert.equal(sizeOfArea(territory, 11, 600), territory.areas[0].cells.length * 600);
  assert.equal(sizeOfArea(territory, 1, 600), null);
  const scene = hideStateLabels({ states: [{ key: '1', name: 'Moja', label: { x: 1 } }, { key: '2', name: 'Tuđa', label: { x: 2 } }] }, new Set([1]));
  assert.deepEqual(scene.states.map((state) => [state.name, state.label]), [['Moja', null], ['Tuđa', { x: 2 }]]);
});

test('karta bez izbora nema oznake jedinica; pojavljuju se izbor, pogoci filtera i jedinice iz prijedloga', () => {
  const pick = (options) => pickShownUnits(nodes, { showAll: false, highlighted: new Set(), ...options }).map((node) => node.id);
  assert.deepEqual(pick({}), []);
  assert.deepEqual(pick({ highlighted: new Set([111]), matched: new Set([221]), moves: [{ memberId: 19 }] }), [111, 221, 19]);
  assert.equal(pick({ showAll: true }).length, nodes.length);
});

// Platno koje broji pozive: provjerava šta se crta, bez pravog crtanja.
function createRecorder() {
  const calls = [];
  const ctx = new Proxy({}, { get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, ...args])), set: (target, key, value) => { target[key] = value; return true; } });
  return { ctx, count: (name) => calls.filter(([key]) => key === name).length };
}

test('pomjeranje karte ne crta prostore ponovo', () => {
  const layers = [];
  const previous = globalThis.document;
  globalThis.document = { createElement: () => { const layer = createRecorder(); layers.push(layer); return { width: 0, height: 0, getContext: () => layer.ctx }; } };
  try {
    const paint = createFormationAreasUnderlay([{ id: 11, color: '#aabbcc', path2d: {}, isSelected: false }], false);
    const screen = createRecorder();
    const at = (cx, scale = 2) => paint(screen.ctx, { camera: { cx, cy: 50, scale }, viewport: { width: 1000, height: 600, dpr: 1 } });
    at(100);
    assert.equal(layers.length, 0, 'prvi kadar i zum idu direktno na platno');
    assert.ok(screen.count('fill') > 0);
    at(100);
    [110, 120, 150].forEach((cx) => at(cx));
    assert.equal(layers.length, 1);
    assert.equal(screen.count('drawImage'), 4);
    at(400);
    assert.equal(layers.length, 2, 'kada karta izađe iz nacrtanog dijela, crta se novi');
    const empty = createRecorder();
    createFormationAreasUnderlay([], false)(empty.ctx, { camera: { cx: 0, cy: 0, scale: 1 }, viewport: { width: 10, height: 10 } });
    assert.equal(empty.count('drawImage'), 0);
  } finally { globalThis.document = previous; }
});

test('strelica se crta samo za kretanje', () => {
  const view = { camera: { cx: 0, cy: 0, scale: 1 }, viewport: { width: 100, height: 100 } };
  const none = createRecorder();
  createMoveArrowsOverlay([])(none.ctx, view);
  assert.equal(none.count('stroke'), 0);
  const one = createRecorder();
  let next = 0;
  createMoveArrowsOverlay([{ from: [0, 0], to: [10, 10], color: '#fff' }], () => { next += 1; })(one.ctx, view);
  assert.deepEqual([one.count('stroke'), one.count('fill'), next], [2, 1, 1]);
});

test('alatke nude nivoe, bataljone van formacija i prikaz svih jedinica', () => {
  const FormationLevelTools = load('components/army/formations/FormationLevelTools.jsx').default;
  const FormationMapTools = load('components/army/formations/FormationMapTools.jsx').default;
  const territory = describeTerritory(baseOf(nodes), { level: 1, domain: 'ground' });
  const formations = { territoryView: { setLevel() {}, setDomain() {} }, selection: { replace() {} } };
  const render = (Component, props) => renderInRouter(React.createElement(Component, props));
  const levels = render(FormationLevelTools, { formations, territory, isLocked: false });
  assert.match(levels, /Brigade[\s\S]*Divizije[\s\S]*Van brigada/);
  assert.doesNotMatch(levels, /Armije|Avijacija/);
  const tools = render(FormationMapTools, { hasSelection: false, wantsCities: false, needsCities: false, wantsUnits: false, needsUnits: false, onCenter() {}, onCitiesChange() {}, onUnitsChange() {} });
  assert.match(tools, /aria-pressed="false"[^>]*>Jedinice</);
  assert.match(render(FormationMapTools, { needsUnits: true }), /aria-pressed="true"[^>]*disabled=""[^>]*>Jedinice|disabled=""[^>]*>Jedinice/);
});
