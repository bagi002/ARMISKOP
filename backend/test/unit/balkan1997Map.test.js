import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { getMapTemplate, listMapCatalog } from '../../src/services/maps/mapCatalogService.js';
import { resolveCityCount } from '../../../shared/economy/cityPlanPolicy.js';
import { cellAtPoint, cellCenterX, cellCenterY, createHexGrid, neighborIndex } from '../../../shared/map/index.js';
import { createProjection } from '../../scripts/maps/realMapRaster.js';
import { validateMapTemplate } from '../../src/services/maps/mapTemplateFormat.js';

// Balkan 1997: bez Jugoslavije, BiH = RS+FBiH, Madjarska, godina 1997 (REQ-SW-640).
const preset = JSON.parse(readFileSync(new URL('../../src/presets/maps/balkan-1997.json', import.meta.url), 'utf8'));

test('katalog sadrzi balkan-1997 sa stvarnom geografijom i godinom 1997', () => {
  const entry = listMapCatalog().find((map) => map.id === 'balkan-1997');
  assert.ok(entry);
  assert.equal(entry.fixedGeography, true);
  assert.equal(entry.suggestedStartYear, 1997);
  const { template } = getMapTemplate('balkan-1997');
  validateMapTemplate(template);
  assert.equal(template.suggestedStartYear, 1997);
});

test('Balkan 1997: nema Jugoslavije; BiH je konfederacija RS+FBiH; Madjarska postoji', () => {
  const names = preset.states.map((state) => state.name);
  assert.ok(!names.some((name) => /jugoslav/i.test(name)));
  assert.ok(names.includes('Mađarska'));
  const bih = preset.states.find((state) => state.name === 'BiH');
  assert.equal(bih?.type, 'confederation');
  assert.deepEqual(bih.memberStates.map((member) => member.name), ['Republika Srpska', 'Federacija BiH']);
  assert.equal(bih.territoryKm2, 0);
  assert.ok(bih.memberStates[0].territoryKm2 >= 20000);
  assert.ok(bih.memberStates[1].territoryKm2 >= 20000);
  const madjarska = preset.states.find((state) => state.name === 'Mađarska');
  assert.ok(madjarska.territoryKm2 >= 85000);
  assert.ok(madjarska.cities.includes('Budimpešta'));
});

test('Balkan 1997: Banja Luka na RS, Sarajevo na FBiH', () => {
  const bih = preset.states.find((state) => state.name === 'BiH');
  const [rs, fbih] = bih.memberStates;
  const owner = new Map(preset.geography.landCells.map((cell, index) => [cell, preset.geography.holders[index]]));
  const rsKey = 's2m0';
  const fbihKey = 's2m1';
  assert.equal(rs.cities[0], 'Banja Luka');
  assert.equal(fbih.cities[0], 'Sarajevo');
  assert.equal(owner.get(rs.cityCells[0]), rsKey);
  assert.equal(owner.get(fbih.cityCells[0]), fbihKey);
});

const config = JSON.parse(readFileSync(new URL('../../scripts/maps/configs/balkan-1997.json', import.meta.url), 'utf8'));
const projection = createProjection(config.bbox);
const grid = createHexGrid(preset.geography.cols, preset.geography.rows);
const owners = new Map(preset.geography.landCells.map((cell, index) => [cell, preset.geography.holders[index]]));
const neighbors = (cell) => [0, 1, 2, 3, 4, 5].map((direction) => neighborIndex(grid, cell, direction)).filter((next) => next >= 0);
function cellOf(lat, lon) {
  const point = projection.toMap(lon, lat);
  return cellAtPoint(grid, point.x, point.y);
}
function flood(start, accepts) {
  const seen = new Set([start]);
  for (const cell of seen) neighbors(cell).forEach((next) => { if (accepts(next)) seen.add(next); });
  return seen;
}

test('Balkan 1997: svaka teritorija je jedan komad, bez eksklava', () => {
  for (const key of new Set(owners.values())) {
    const cells = [...owners.keys()].filter((cell) => owners.get(cell) === key);
    assert.equal(flood(cells[0], (cell) => owners.get(cell) === key).size, cells.length, key);
  }
});

test('Balkan 1997: sporna mjesta pripadaju pravoj teritoriji', () => {
  const places = {
    s1: [[42.65, 18.09], [45.351, 18.998]], s2m0: [[44.872, 18.81], [45.03, 18.69], [45.01, 18.33]],
    s2m1: [[43.667, 18.976], [42.923, 17.615], [44.817, 15.87]], s7: [[39.62, 19.92]]
  };
  for (const [key, points] of Object.entries(places)) points.forEach(([lat, lon]) => assert.equal(owners.get(cellOf(lat, lon)), key, `${lat},${lon}`));
});

test('Balkan 1997: nema zatvorenog mora, nijedan krug u kopnu', () => {
  const sea = flood(0, (cell) => !owners.has(cell));
  for (let cell = 0; cell < grid.size; cell += 1) {
    if (owners.has(cell) || sea.has(cell)) continue;
    const { lat, lon } = projection.toGeo(cellCenterX(grid, cell), cellCenterY(grid, cell));
    assert.fail(`zatvoreno more na ${lat},${lon}`);
  }
});

test('Balkan 1997: RS nema suzenje od jedne celije', () => {
  const rs = [...owners.keys()].filter((cell) => owners.get(cell) === 's2m0');
  for (const removed of rs) {
    const accepts = (cell) => cell !== removed && owners.get(cell) === 's2m0';
    const side = flood(rs.find(accepts), accepts).size;
    // Vrh od par celija na rubu nije suzenje izmedju djelova teritorije.
    assert.ok(Math.min(side, rs.length - 1 - side) < 4, `suzenje na ćeliji ${removed}`);
  }
});

test('Balkan 1997: svaki grad mape zaista nastaje u partiji', () => {
  preset.states.flatMap((state) => state.memberStates ?? [state]).forEach((territory) => {
    assert.equal(territory.cities.length, resolveCityCount(territory.territoryKm2), territory.name);
  });
});

test('Balkan 1997: entiteti specijalna policija do 500, bez UN; BiH je pocetna UN clanica', () => {
  for (const name of ['Republika Srpska', 'Federacija BiH']) {
    const rules = preset.scenario.confederationRules[name];
    assert.equal(rules.unAllowed, false);
    assert.equal(rules.armyAllowed, true);
    assert.equal(rules.armyLimit, 500);
    const armies = preset.scenario.armies[name];
    assert.equal(armies.length, 1);
    assert.equal(armies[0].personnel, 500);
    assert.equal(armies[0].unitType, 'special');
    assert.match(armies[0].name, /^Policija /);
  }
  assert.deepEqual(preset.scenario.armies.BiH, []);
  assert.ok(preset.scenario.unMembers.includes('BiH'));
  assert.ok(!preset.scenario.unMembers.includes('Republika Srpska'));
  assert.ok(!preset.scenario.unMembers.includes('Federacija BiH'));
  assert.ok(!preset.scenario.unMembers.includes('Srbija'));
  assert.ok(preset.scenario.relations.length > 0);
});
