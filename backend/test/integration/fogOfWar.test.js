import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyFogOfWar, resolveAlliedStateIds } from '../../../shared/map/fogOfWar.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { buildFogPath, describeFog, listFoggedCells } from '../../../frontend/src/utils/mapFogUi.js';

// Magla rata u SP/MP (REQ-SW-616).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-fog-')), 'fog.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function getMap(simulationId, playerId = null) {
  const headers = playerId ? { 'X-Player-Id': String(playerId) } : {};
  const response = await fetch(`${baseUrl}/${simulationId}/map`, { headers });
  const json = await response.json();
  assert.equal(response.status, 200, JSON.stringify(json));
  return json.data;
}

// Traka 1 x 20 celija: drzava 1 drzi 0-4, drzava 2 drzi 5-19.
const MAP = { cols: 20, rows: 1, landCells: [...Array(20).keys()] };
const HOLDERS = MAP.landCells.map((cell) => (cell < 5 ? 1 : 2));
const STATES = [{ id: 1, confederationId: null }, { id: 2, confederationId: null }];

test('magla samo u SP i MP, ne u GM i GM multiplayer', () => {
  assert.equal(resolveModeCapabilities('single_player').fogOfWar, true);
  assert.equal(resolveModeCapabilities('multiplayer').fogOfWar, true);
  assert.equal(resolveModeCapabilities('gm').fogOfWar, false);
  assert.equal(resolveModeCapabilities('gm_multiplayer').fogOfWar, false);
});

test('vidokrug: teritorija +2, jedinica +3, baza +5; tudje van vidokruga se skriva', () => {
  const units = [
    { id: 1, stateId: 1, cell: 3, parentId: 10 }, { id: 10, stateId: 1, cell: null, parentId: null },
    { id: 2, stateId: 2, cell: 6, parentId: 20 }, { id: 20, stateId: 2, cell: null, parentId: null },
    { id: 3, stateId: 2, cell: 15, parentId: 30 }, { id: 30, stateId: 2, cell: null, parentId: null }
  ];
  const airBases = [{ id: 1, stateId: 2, cell: 17 }];
  const battles = [{ id: 1, attackerStateId: 2, defenderStateId: 9, centerCell: 18, targetCells: [18], backlineCells: [19] }];
  const fogged = applyFogOfWar({ map: MAP, holders: HOLDERS, states: STATES, ownIds: [1], units, airBases, battles });
  assert.deepEqual(fogged.fog.visibleCells, [0, 1, 2, 3, 4, 5, 6], 'teritorija 0-4 +2 polja, jedinica na 3 dosegne 6');
  assert.deepEqual(fogged.units.map((unit) => unit.id).sort((a, b) => a - b), [1, 2, 10, 20], 'tudja jedinica na 6 i njena formacija ostaju');
  assert.deepEqual(fogged.airBases, []);
  assert.deepEqual(fogged.battles, []);

  const withBase = applyFogOfWar({ map: MAP, holders: HOLDERS, states: STATES, ownIds: [1], units: [], airBases: [{ id: 2, stateId: 1, cell: 10 }], battles: [] });
  assert.deepEqual(withBase.fog.visibleCells.filter((cell) => cell > 6), [7, 8, 9, 10, 11, 12, 13, 14, 15]);
  const myBattle = applyFogOfWar({ map: MAP, holders: HOLDERS, states: STATES, ownIds: [1], battles: [{ id: 5, attackerStateId: 1, defenderStateId: 2, targetCells: [12], backlineCells: [] }] });
  assert.equal(myBattle.battles.length, 1);
  assert.ok(myBattle.fog.visibleCells.includes(13), 'oko moje bitke +1');
});

test('konfederacija dijeli vidokrug sa clanicama', () => {
  const states = [{ id: 1, isConfederation: true, confederationId: null }, { id: 2, confederationId: 1 }, { id: 3, confederationId: 1 }, { id: 4, confederationId: null }];
  assert.deepEqual([...resolveAlliedStateIds(states, [2])].sort(), [1, 2, 3]);
  assert.deepEqual([...resolveAlliedStateIds(states, [4])], [4]);
});

test('vlada u egzilu koju sam sponzorisao vidi se bez magle (REQ-SW-803)', () => {
  const holders = MAP.landCells.map((cell) => (cell < 5 ? 1 : cell >= 15 ? 3 : 2));
  const states = [...STATES, { id: 3, confederationId: null }];
  const units = [{ id: 7, stateId: 3, cell: 18, parentId: null }];
  const plain = applyFogOfWar({ map: MAP, holders, states, ownIds: [1], units });
  assert.ok(!plain.fog.visibleCells.includes(17), 'bez veze vlada je pod maglom');
  assert.deepEqual(plain.units, []);
  const sponsored = applyFogOfWar({ map: MAP, holders, states, ownIds: [1], sponsoredIds: [3], units });
  assert.deepEqual(sponsored.fog.visibleCells.filter((cell) => cell >= 13), [13, 14, 15, 16, 17, 18, 19], 'teritorija vlade +2');
  assert.deepEqual(sponsored.units.map((unit) => unit.id), [7]);
});

test('UI magle: celije pod maglom, putanja i oznaka; bez magle nista', () => {
  const fog = { visibleCells: [0, 1, 2, 3, 4] };
  assert.equal(listFoggedCells(MAP, fog).length, 15);
  assert.match(buildFogPath(MAP, fog), /^M/);
  assert.equal(describeFog(MAP, fog), 'Magla rata · vidiš 25% kopna');
  assert.equal(buildFogPath(MAP, null), null);
  assert.equal(buildFogPath(MAP, { visibleCells: MAP.landCells }), null, 'sve vidljivo');
  assert.equal(describeFog(MAP, null), null);
});

test('API /map: SP igrac dobija maglu i samo vidljive tudje jedinice; GM sve', async () => {
  const sp = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  const record = await getMap(sp.id, sp.players[0].id);
  assert.ok(record.fog && Array.isArray(record.fog.visibleCells) && record.fog.visibleCells.length > 0);
  assert.ok(record.fog.visibleCells.length < record.map.landCells.length, 'dio kopna je pod maglom');
  const visible = new Set(record.fog.visibleCells);
  const allied = resolveAlliedStateIds(record.states, record.states.filter((state) => Number(state.playerId) === Number(sp.players[0].id)).map((state) => state.id));
  for (const unit of record.units.filter((entry) => entry.cell !== null && !allied.has(Number(entry.stateId)))) {
    assert.ok(visible.has(Number(unit.cell)), `tudja jedinica ${unit.name} mora biti u vidokrugu`);
  }
  const spectator = await getMap(sp.id);
  assert.ok(spectator.fog, 'posmatrac bez sjedista takodje dobija maglu');

  const gm = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const gmRecord = await getMap(gm.id);
  assert.equal(gmRecord.fog, null);
  assert.ok(gmRecord.units.length >= record.units.length);
});
