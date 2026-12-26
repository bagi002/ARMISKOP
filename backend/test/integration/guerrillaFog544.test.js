import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyFogOfWar, resolveAlliedStateIds } from '../../../shared/map/fogOfWar.js';
import { GUERRILLA_FOG_NOTE, hideUnspottedGuerrillas } from '../../../shared/map/guerrillaFog.js';
import { createHexGrid, neighborIndex } from '../../../shared/map/hexGrid.js';

// Magla rata za gerilske jedinice (Issue #544, REQ-SW-1150..1152).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-guerrilla-fog-')), 'fog.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { getSimulationMapRecord } = await import('../../src/services/simulationMapService.js');
const { applyViewerFog } = await import('../../src/services/maps/mapFogService.js');
const { mapStatePlayers } = await import('../../src/repositories/simulationPlayerRepository.js');

await initializeDatabase();

// Traka 1 x 20 celija: drzava 1 drzi 0-4, drzava 2 drzi 5-19; drzava 3 je vlada u egzilu bez teritorije.
const MAP = { cols: 20, rows: 1, landCells: [...Array(20).keys()] };
const HOLDERS = MAP.landCells.map((cell) => (cell < 5 ? 1 : 2));
const STATES = [{ id: 1, confederationId: null }, { id: 2, confederationId: null }, { id: 3, confederationId: null }];
const mine = { id: 1, stateId: 1, cell: 4, parentId: null };
const guerrilla = (cell, extra = {}) => ({ id: 9, stateId: 3, cell, parentId: 90, isGuerrilla: true, ...extra });
const formation = { id: 90, stateId: 3, cell: null, parentId: null };
const fogFor = (units, extra = {}) => applyFogOfWar({ map: MAP, holders: HOLDERS, states: STATES, ownIds: [1], units, ...extra });
const ids = (result) => result.units.map((unit) => unit.id).sort((a, b) => a - b);

test('tuđa gerila u vidokrugu, ali dalje od susjednog polja, ostaje skrivena sa formacijom', () => {
  const result = fogFor([mine, guerrilla(6), formation]);
  assert.ok(result.fog.visibleCells.includes(6), 'polje je u običnom vidokrugu');
  assert.deepEqual(ids(result), [1]);
});

test('gerila na istom ili susjednom polju moje jedinice se vidi', () => {
  assert.deepEqual(ids(fogFor([mine, guerrilla(5), formation])), [1, 9, 90]);
  assert.deepEqual(ids(fogFor([mine, guerrilla(4), formation])), [1, 9, 90]);
});

test('obična tuđa jedinica i dalje prati običan vidokrug', () => {
  const regular = { id: 9, stateId: 3, cell: 6, parentId: null, isGuerrilla: false };
  assert.deepEqual(ids(fogFor([mine, regular])), [1, 9]);
});

test('gerila u bitki moje strane se vidi i van susjednog polja', () => {
  const battles = [{ id: 7, attackerStateId: 3, defenderStateId: 1, targetCells: [3], backlineCells: [] }];
  assert.deepEqual(ids(fogFor([mine, guerrilla(6, { engagedBattleId: 7 })], { battles })), [1, 9]);
  assert.deepEqual(ids(fogFor([mine, guerrilla(6, { engagedBattleId: 8 })], { battles })), [1]);
});

test('matična država i osnivač/sponzor uvijek vide svoju gerilu', () => {
  const far = [guerrilla(18), formation];
  assert.deepEqual(ids(applyFogOfWar({ map: MAP, holders: HOLDERS, states: STATES, ownIds: [3], units: far })), [9, 90]);
  assert.deepEqual(ids(fogFor(far, { sponsoredIds: [3] })), [9, 90]);
  assert.deepEqual(ids(fogFor(far)), []);
});

test('jedinica kojom komanduje moja strana nije skrivena pravilom gerile', () => {
  const deployed = guerrilla(18, { deployment: { senderStateId: 1, recipientStateId: 2 } });
  assert.deepEqual(ids(fogFor([deployed])), [9]);
});

test('pravilo bez tuđe gerile vraća isti spisak i ima opis za legendu', () => {
  const units = [mine];
  assert.equal(hideUnspottedGuerrillas({ map: MAP, units, isAllied: () => false }), units);
  assert.match(GUERRILLA_FOG_NOTE, /susjednom polju/);
});

// Šablon nema vojske, pa se jedinice ubacuju u zapis koji prolazi kroz pravi servis magle (mod, vlasnici, sponzori).
function scenario(record, ownIds) {
  const grid = createHexGrid(record.map.cols, record.map.rows);
  const land = record.map.landCells.map(Number);
  const ring = (cell) => [...Array(6).keys()].map((direction) => neighborIndex(grid, cell, direction));
  const allied = resolveAlliedStateIds(record.states, ownIds);
  const ownCell = land.find((cell, local) => allied.has(Number(record.map.holders[local])));
  const nearCell = ring(ownCell).find((cell) => land.includes(cell));
  const foreignId = record.states.find((state) => !allied.has(Number(state.id)) && !state.isConfederation).id;
  const spotted = new Set([ownCell, ...ring(ownCell)]);
  const own = { id: 1, stateId: ownIds[0], cell: ownCell, parentId: null, isGuerrilla: false };
  const near = { id: 2, stateId: foreignId, cell: nearCell, parentId: null, isGuerrilla: true };
  const farCell = (fog) => fog.visibleCells.find((cell) => !spotted.has(Number(cell)));
  return { own, near, foreignId, farCell };
}

test('servis magle: SP igrač ne dobija tuđu gerilu van susjednog polja, GM vidi sve', async () => {
  const sp = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  const playerId = sp.players[0].id;
  const ownIds = [...(await mapStatePlayers(sp.id)).entries()].filter(([, owner]) => owner === Number(playerId)).map(([id]) => id);
  const base = await getSimulationMapRecord(sp.id, { playerId });
  const { own, near, foreignId, farCell } = scenario(base, ownIds);
  const probe = await applyViewerFog(sp.id, { ...base, units: [own, near], airBases: [] }, playerId);
  assert.deepEqual(probe.units.map((unit) => unit.id), [1, 2], 'gerila pored moje jedinice se vidi');
  const far = { id: 3, stateId: foreignId, cell: farCell(probe.fog), parentId: null, isGuerrilla: true };
  const regular = { ...far, id: 4, isGuerrilla: false };
  const fogged = await applyViewerFog(sp.id, { ...base, units: [own, near, far, regular], airBases: [] }, playerId);
  assert.deepEqual(fogged.units.map((unit) => unit.id), [1, 2, 4], 'gerila u vidokrugu, ali ne pored moje jedinice, je skrivena');
  const spectator = await applyViewerFog(sp.id, { ...base, units: [own, near, far], airBases: [] }, null);
  assert.ok(!spectator.units.some((unit) => unit.isGuerrilla), 'posmatrač bez sjedišta ne vidi tuđu gerilu');

  const gm = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const gmRecord = await applyViewerFog(gm.id, { ...base, units: [own, near, far], airBases: [] }, null);
  assert.equal(gmRecord.fog, null);
  assert.deepEqual(gmRecord.units.map((unit) => unit.id), [1, 2, 3], 'GM vidi svaku gerilu');
});
