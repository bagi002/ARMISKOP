import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { computeGeographyAnchors, geographyKm2, normalizeFixedGeography } from '../../../shared/map/index.js';
import { buildPreviewRequest, resolveMapActions } from '../../../frontend/src/utils/mapCatalogUi.js';
import { computeLayoutResult } from '../../../frontend/src/utils/mapLayoutCompute.js';
import {
  applyGeographyBrush, applyGeographyKm2, brushCellsAt, buildStateKeyMap, freezeGeography, geographyTerritoryKm2, remapGeographyKeys
} from '../../../frontend/src/utils/geographyEditUi.js';
import { buildMapSavePayload, templateToDraft } from '../../../frontend/src/utils/mapDraftUi.js';
import { buildTemplateFromEditor } from '../../src/services/maps/mapTemplateDraft.js';

// Gotova geografija predefinisane mape (REQ-SW-594): provjera, povrsine, polozaji, pregled i zakljucan editor.
const balkan = JSON.parse(readFileSync(new URL('../../src/presets/maps/balkan-1950.json', import.meta.url), 'utf8'));
const tiny = { cols: 4, rows: 3, landCells: [0, 1, 4, 5, 6], holders: ['s0', 's0', 's1', 's1', 's1'] };

test('geografija se provjerava: celije u mrezi, bez ponavljanja, svaka sa poznatom drzavom', () => {
  assert.deepEqual(normalizeFixedGeography(tiny, new Set(['s0', 's1'])).holders, tiny.holders);
  assert.throws(() => normalizeFixedGeography({ ...tiny, landCells: [0, 1, 4, 5, 99] }), /van mreže/);
  assert.throws(() => normalizeFixedGeography({ ...tiny, landCells: [0, 0, 4, 5, 6] }), /ponavlja/);
  assert.throws(() => normalizeFixedGeography({ ...tiny, holders: ['s0'] }), /svaka ćelija/);
  assert.throws(() => normalizeFixedGeography(tiny, new Set(['s0'])), /nepoznata država "s1"/);
  assert.deepEqual([...geographyKm2(tiny)], [['s0', 200], ['s1', 300]]);
  const anchors = computeGeographyAnchors(tiny);
  assert.ok(anchors.get('s0').x < anchors.get('s1').x || anchors.get('s0').y < anchors.get('s1').y);
});

test('Balkan 1950 ima stvarnu geografiju: povrsine odgovaraju celijama, gradovi su na celijama svoje drzave', () => {
  const km2 = geographyKm2(normalizeFixedGeography(balkan.geography));
  const territories = balkan.states.flatMap((state, index) => (state.memberStates
    ? state.memberStates.map((member, memberIndex) => [`s${index}m${memberIndex}`, member])
    : [[`s${index}`, state]]));
  assert.equal(territories.length, 11);
  const ownerByCell = new Map(balkan.geography.landCells.map((cell, index) => [cell, balkan.geography.holders[index]]));
  for (const [key, territory] of territories) {
    assert.equal(km2.get(key), territory.territoryKm2, territory.name);
    territory.cityCells.forEach((cell, index) => assert.equal(ownerByCell.get(cell), key, territory.cities[index]));
  }
});

test('pregled crta gotovu geografiju, a mapa se otvara u editoru', () => {
  const preview = buildPreviewRequest(balkan);
  assert.equal(preview.request.mode, 'fixed');
  const result = computeLayoutResult(preview.request);
  assert.equal(result.cells.length, balkan.geography.landCells.length);
  assert.deepEqual(result.keys, balkan.geography.holders);
  assert.equal(resolveMapActions({ id: 'balkan-1950', source: 'builtin', fixedGeography: true }).canEdit, true);
});

test('cetka: dodijeli drzavi samo kopno, dodaj kopno iz mora, napravi more', () => {
  const assigned = applyGeographyBrush(tiny, [1, 2], 'assign', 's1');
  assert.deepEqual(assigned.landCells, [0, 1, 4, 5, 6]);
  assert.equal(assigned.holders[1], 's1');
  const grown = applyGeographyBrush(tiny, [2], 'land', 's0');
  assert.deepEqual(grown.landCells, [0, 1, 2, 4, 5, 6]);
  const sunk = applyGeographyBrush(tiny, [0, 6], 'sea', null);
  assert.deepEqual(sunk.landCells, [1, 4, 5]);
  assert.deepEqual(tiny.landCells, [0, 1, 4, 5, 6], 'original se ne mijenja');
  const big = { cols: 10, rows: 10, landCells: [55], holders: ['s0'] };
  assert.equal(brushCellsAt(big, { x: 9.5, y: 8.5 }, 1).length, 7);
  assert.ok(brushCellsAt(big, { x: 0.8, y: 1 }, 0).length === 0, 'ivica mreže ostaje more');
});

test('brisanje i promjena drzava preslikavaju kljuceve celija', () => {
  const states = [{ type: 'standard' }, { type: 'standard' }, { type: 'standard' }];
  const geography = { cols: 4, rows: 4, landCells: [5, 6, 9], holders: ['s0', 's1', 's2'] };
  const afterDelete = remapGeographyKeys(geography, buildStateKeyMap(states, [states[0], states[2]], 1));
  assert.deepEqual(afterDelete, { cols: 4, rows: 4, landCells: [5, 9], holders: ['s0', 's1'] });
  const members = [{ name: 'A' }, { name: 'B' }];
  const confed = [{ type: 'confederation', memberStates: members }, { type: 'standard' }];
  const withoutA = [{ type: 'confederation', memberStates: [members[1]] }, { type: 'standard' }];
  const memberGeo = { cols: 4, rows: 4, landCells: [5, 6, 9], holders: ['s0m0', 's0m1', 's1'] };
  assert.deepEqual(remapGeographyKeys(memberGeo, buildStateKeyMap(confed, withoutA)).holders, ['s0m0', 's1']);
  const toGroup = [{ type: 'confederation', memberStates: [{ name: 'X' }] }, { type: 'standard' }];
  assert.deepEqual(remapGeographyKeys(geography, buildStateKeyMap(states.slice(0, 2), toGroup)).holders, ['s0m0', 's1', 's2']);
  const km2 = geographyTerritoryKm2(memberGeo);
  assert.deepEqual(applyGeographyKm2(confed, km2).map((state) => state.territoryKm2 ?? state.memberStates.map((m) => m.territoryKm2)),
    [['100', '100'], '100']);
});

test('generisani raspored se zamrzava, a nacrt i cuvanje nose geografiju; server racuna povrsine', () => {
  assert.deepEqual(freezeGeography({ cols: 4, rows: 3, cells: [1, 2], keys: ['s0', 's1'] }), { cols: 4, rows: 3, landCells: [1, 2], holders: ['s0', 's1'] });
  const draft = templateToDraft(balkan);
  assert.equal(draft.geography.landCells.length, balkan.geography.landCells.length);
  const payload = buildMapSavePayload({
    name: 'Moj Balkan', description: '', startYear: '1960', statesForSubmit: [], colors: {}, seed: 'x', anchors: {},
    cityPlans: [], cityMarkers: [], decor: null, geography: tiny
  });
  assert.deepEqual(payload.map.geography, tiny);
  const states = [
    { name: 'Alfa', type: 'standard', startingBudgetEur: '1000', territoryKm2: '999' },
    { name: 'Beta', type: 'standard', startingBudgetEur: '1000', territoryKm2: '1' }
  ];
  const template = buildTemplateFromEditor({ name: 'T', states, map: { seed: 'x', geography: tiny } }, 'moja-1');
  assert.deepEqual(template.states.map((state) => state.territoryKm2), [200, 300]);
  assert.deepEqual(template.geography.holders, tiny.holders);
  assert.throws(() => buildTemplateFromEditor({ name: 'T', states, map: { seed: 'x', geography: { ...tiny, holders: ['s0', 's0', 's1', 's1', 's7'] } } }, 'moja-1'),
    /nepoznata država/);
});
