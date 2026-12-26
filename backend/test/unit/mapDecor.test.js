import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMapDecor, buildMapLayout, cellAtPoint, cellCenterX, cellCenterY, createDefaultDecorSettings, createHexGrid,
  normalizeDecorSettings, roadKey, resolveSettlementClass
} from '../../../shared/map/index.js';

function createMap(seed = 'decor-1') {
  const { continent } = buildMapLayout({ seed, states: [{ key: 'a', km2: 160000 }, { key: 'b', km2: 140000 }] });
  return { seed, cols: continent.cols, rows: continent.rows, landCells: continent.landCells };
}

function createCities(map) {
  const step = Math.floor(map.landCells.length / 12);
  return Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    cell: map.landCells[index * step + Math.floor(step / 2)],
    population: index === 0 ? 400000 : index < 3 ? 150000 : 30000,
    isCapital: index === 0
  }));
}

test('kozmeticki detalji su deterministicki za isti seed i gradove', () => {
  const map = createMap();
  const cities = createCities(map);
  assert.deepEqual(buildMapDecor(map, cities), buildMapDecor(map, cities));
  assert.notDeepEqual(buildMapDecor(createMap('decor-2'), []).rivers, buildMapDecor(map, []).rivers);
});

test('glavnih rijeka ima jedna na 320 celija, dovoljno su duge i teku do mora, rijeke ili jezera', () => {
  const map = createMap();
  const decor = buildMapDecor(map, createCities(map));
  const mainRivers = decor.rivers.filter((river) => river.end !== 'join');
  assert.ok(mainRivers.length > 0 && mainRivers.length <= Math.round(map.landCells.length / 320));
  assert.ok(mainRivers.every((river) => river.cellCount >= 9));
  assert.ok(decor.rivers.filter((river) => river.end === 'join').every((river) => river.cellCount >= 7));
  for (const river of decor.rivers) {
    assert.ok(['sea', 'join', 'lake'].includes(river.end));
    assert.equal(river.points.length, river.widths.length);
    assert.ok(river.name);
  }
  assert.equal(decor.lakes.length, decor.rivers.filter((river) => river.end === 'lake').length);
  assert.equal(new Set(decor.rivers.map((river) => river.name)).size, decor.rivers.length);
});

test('sume pokrivaju do 22% kopna u vecim povrsinama i nikad celiju grada', () => {
  const map = createMap();
  const cities = createCities(map);
  const decor = buildMapDecor(map, cities);
  assert.ok(decor.forests.cells.length <= Math.round(map.landCells.length * 0.22));
  assert.ok(decor.forests.cells.length >= Math.round(map.landCells.length * 0.15));
  const forestSet = new Set(decor.forests.cells);
  assert.ok(cities.every((city) => !forestSet.has(city.cell)));
});

test('putevi povezuju gradove, magistrala dodiruje glavni grad, pruge samo > 100.000', () => {
  const map = createMap();
  const cities = createCities(map);
  const decor = buildMapDecor(map, cities);
  assert.ok(decor.roads.length >= cities.length - 1);
  const byId = new Map(cities.map((city) => [city.id, city]));
  for (const road of decor.roads) {
    const touchesCapital = byId.get(road.fromCityId).isCapital || byId.get(road.toCityId).isCapital;
    assert.equal(road.kind, touchesCapital ? 'highway' : 'road');
  }
  for (const railway of decor.railways) {
    assert.ok(byId.get(railway.fromCityId).population > 100000 && byId.get(railway.toCityId).population > 100000);
  }
  assert.equal(decor.railways.length, 2);
});

test('velicina naselja prati broj stanovnika', () => {
  assert.deepEqual([10000, 40000, 90000, 200000, 900000].map(resolveSettlementClass), [0, 1, 2, 3, 4]);
  const map = createMap();
  const decor = buildMapDecor(map, createCities(map));
  const capital = decor.settlements.find((settlement) => settlement.isCapital);
  const small = decor.settlements.find((settlement) => settlement.sizeClass === 1);
  assert.ok(capital.blocks.length > small.blocks.length && capital.radius > small.radius);
});

test('cellAtPoint vraca celiju ciji je centar najblizi', () => {
  const grid = createHexGrid(30, 20);
  for (const cell of [0, 31, 77, 299, 599]) {
    assert.equal(cellAtPoint(grid, cellCenterX(grid, cell) + 0.3, cellCenterY(grid, cell) - 0.2), cell);
  }
  assert.equal(cellAtPoint(grid, -5, -5), -1);
});

test('podesavanja detalja: normalizacija ogranicava parametre i odbacuje neispravne izmjene', () => {
  const settings = normalizeDecorSettings({
    seed: 'ab12', params: { riverDensity: 99, forestShare: -1, riverMinLength: 'x' },
    edits: { rivers: { added: [{ id: 'a', points: [[1, 2]] }, { id: 'b', points: [[1, 2], [3, 'q'], [4, 5]] }] }, roads: { added: [[3, 3], [9, 2]] } }
  });
  assert.equal(settings.seed, 'ab12');
  assert.equal(settings.params.riverDensity, 3);
  assert.equal(settings.params.forestShare, 0);
  assert.equal(settings.params.riverMinLength, createDefaultDecorSettings().params.riverMinLength);
  assert.deepEqual(settings.edits.rivers.added.map((river) => river.points.length), [2]);
  assert.deepEqual(settings.edits.roads.added, [[2, 9]]);
});

test('rucne izmjene: uklonjena i rucna rijeka, jezero, suma cetkom i put', () => {
  const map = createMap();
  const cities = createCities(map);
  const base = buildMapDecor(map, cities);
  const removedRiver = base.rivers[0].key;
  const removedRoad = base.roads[0].key;
  const settings = createDefaultDecorSettings();
  settings.edits.rivers.removed.push(removedRiver);
  settings.edits.rivers.added.push({ id: 'r1', name: 'Moja', points: [[40, 30], [42, 33], [45, 34]] });
  settings.edits.lakes.added.push({ id: 'j1', x: 40, y: 30, size: 1.5 });
  settings.edits.forests.added.push(map.landCells[5]);
  settings.edits.roads.removed.push(removedRoad);
  const decor = buildMapDecor(map, cities, settings);
  assert.ok(!decor.rivers.some((river) => river.key === removedRiver));
  assert.ok(decor.rivers.some((river) => river.key === 'm:r1' && river.name === 'Moja' && river.isManual));
  assert.ok(decor.lakes.some((lake) => lake.key === 'j:j1'));
  assert.ok(decor.forests.cells.includes(map.landCells[5]));
  assert.ok(!decor.roads.some((road) => road.key === removedRoad));
  assert.equal(roadKey(9, 2), '2-9');
});

test('novi izgled (seed detalja) mijenja rijeke, a podrazumijevani izgled prati seed mape', () => {
  const map = createMap();
  const a = buildMapDecor(map, [], null);
  const b = buildMapDecor(map, [], { seed: 'novo1' });
  assert.notDeepEqual(a.rivers.map((river) => river.key), b.rivers.map((river) => river.key));
});
