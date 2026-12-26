import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { START_YEAR_MIN, isValidStartYear } from '../../../shared/game/index.js';
import { geographyKm2, normalizeFixedGeography } from '../../../shared/map/index.js';
import { createProjection, rasterizeTerritories } from '../../scripts/maps/realMapRaster.js';
import { listMapCatalog } from '../../src/services/maps/mapCatalogService.js';

// Mape sa stvarnom geografijom i pocetna godina (REQ-SW-595).
const PRESETS = new URL('../../src/presets/maps/', import.meta.url);
const presets = readdirSync(PRESETS).filter((file) => file.endsWith('.json')).map((file) => JSON.parse(readFileSync(new URL(file, PRESETS), 'utf8')));

test('katalog ima 7 mapa; 6 sa gotovom geografijom (5 stvarnih i izmisljeno Srebrno more); godina moze biti i daleka proslost', () => {
  const catalog = listMapCatalog();
  assert.equal(catalog.length, 7);
  assert.deepEqual(catalog.filter((map) => map.fixedGeography).map((map) => map.id).sort(),
    ['balkan-1950', 'balkan-1997', 'skandinavija', 'srebrno-more', 'srednja-evropa', 'zapadna-evropa']);
  assert.equal(START_YEAR_MIN, 1);
  assert.ok(isValidStartYear(298) && isValidStartYear(1272) && !isValidStartYear(0) && !isValidStartYear(2501));
});

test('svaka mapa sa stvarnom geografijom: povrsine su celije, gradovi na svojoj teritoriji, imena gradova jedinstvena', () => {
  for (const preset of presets.filter((entry) => entry.geography)) {
    const geography = normalizeFixedGeography(preset.geography);
    const km2 = geographyKm2(geography);
    const owner = new Map(geography.landCells.map((cell, index) => [cell, geography.holders[index]]));
    const territories = preset.states.flatMap((state, index) => (state.memberStates
      ? state.memberStates.map((member, memberIndex) => [`s${index}m${memberIndex}`, member])
      : [[`s${index}`, state]]));
    const names = territories.flatMap(([, territory]) => territory.cities);
    assert.equal(new Set(names).size, names.length, preset.id);
    for (const [key, territory] of territories) {
      assert.equal(km2.get(key), territory.territoryKm2, `${preset.id}: ${territory.name}`);
      territory.cityCells.forEach((cell) => assert.equal(owner.get(cell), key, `${preset.id}: ${territory.name}`));
    }
    assert.ok(preset.decor.edits.rivers.added.length > 0, preset.id);
  }
});

test('rasterizacija stvarne karte: kvadrat 2° x 2° na 50° sjeverno ima ~31.600 km² i jedan komad', () => {
  const square = [[[10, 49], [12, 49], [12, 51], [10, 51], [10, 49]]];
  const projection = createProjection([9, 48, 13, 52]);
  const polygons = [{ rings: square, box: [10, 49, 12, 51] }];
  const { landCells, holders } = rasterizeTerritories(projection, [{ key: 's0', polygons }]);
  const km2 = landCells.length * 100;
  // 2° geografske duzine na 50° = 143 km, 2° sirine = 221 km -> ~31.600 km²
  assert.ok(Math.abs(km2 - 31650) < 1500, `${km2}`);
  assert.ok(holders.every((key) => key === 's0'));
});
