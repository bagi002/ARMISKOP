import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  GAME_MODE_KEYS,
  normalizeGameMode,
  parseGameMode,
  resolveModeCapabilities
} from '../../../shared/game/gameModes.js';

// REQ-SW-570: cetiri moda igre, tabela sposobnosti i jednokratna migracija starih vrijednosti.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-modes-test-')), 'modes.sqlite');

const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { migrateGameModes, GAME_MODES_MIGRATION_ID } = await import('../../src/config/schemas/gameModeMigration.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

const STATES = [
  { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
  { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000, playerIndex: 1 },
  { name: 'Gama', type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000 }
];
const TWO_PLAYERS = [{ name: 'Ana' }, { name: 'Boris' }];

test('tabela sposobnosti pokriva sva cetiri moda', () => {
  assert.deepEqual(GAME_MODE_KEYS, ['gm', 'gm_multiplayer', 'single_player', 'multiplayer']);
  const table = Object.fromEntries(GAME_MODE_KEYS.map((key) => [key, resolveModeCapabilities(key)]));
  assert.deepEqual(table.gm, { usesSeats: false, minPlayers: 0, maxPlayers: 0, gmTools: 'all', turnTrigger: 'direct', battleApproval: 'modal', aiStatesWithoutPlayer: false, everyStateNeedsPlayer: false, maxStatesPerPlayer: null, navProfile: 'full', fogOfWar: false });
  assert.deepEqual(table.gm_multiplayer, { usesSeats: true, minPlayers: 2, maxPlayers: 8, gmTools: 'none', turnTrigger: 'ready', battleApproval: 'default', aiStatesWithoutPlayer: false, everyStateNeedsPlayer: true, maxStatesPerPlayer: null, navProfile: 'full', fogOfWar: false });
  assert.deepEqual(table.single_player, { usesSeats: true, minPlayers: 1, maxPlayers: 1, gmTools: 'none', turnTrigger: 'ready', battleApproval: 'default', aiStatesWithoutPlayer: true, everyStateNeedsPlayer: false, maxStatesPerPlayer: 1, navProfile: 'play', fogOfWar: true });
  assert.deepEqual(table.multiplayer, { usesSeats: true, minPlayers: 2, maxPlayers: 8, gmTools: 'none', turnTrigger: 'ready', battleApproval: 'default', aiStatesWithoutPlayer: true, everyStateNeedsPlayer: false, maxStatesPerPlayer: null, navProfile: 'play', fogOfWar: true });
});

test('ulaz: prazno i stari single su GM, nepoznat mod je greska; citanje nikad ne pada', () => {
  assert.equal(parseGameMode(undefined), 'gm');
  assert.equal(parseGameMode('single'), 'gm');
  assert.equal(parseGameMode('multiplayer'), 'multiplayer');
  assert.equal(parseGameMode('battle_royale'), null);
  assert.equal(normalizeGameMode('battle_royale'), 'gm');
  assert.equal(normalizeGameMode(null), 'gm');
  assert.equal(resolveModeCapabilities('nepoznat').usesSeats, false);
});

test('API: nepoznat mod daje 400', async () => {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'X', startYear: 2030, mode: 'battle_royale', states: STATES })
  });
  assert.equal(response.status, 400);
});

test('kreiranje: GM bez igraca, GM multiplayer trazi igraca za svaku drzavu', async () => {
  const gm = await createSimulationRecord({ name: 'GM', startYear: 2030, states: STATES });
  assert.equal(gm.mode, 'gm');
  assert.equal(gm.players.length, 0);
  await assert.rejects(
    createSimulationRecord({ name: 'GMMP', startYear: 2030, mode: 'gm_multiplayer', players: TWO_PLAYERS, states: STATES }),
    /mora biti dodijeljena/
  );
});

test('kreiranje: Multiplayer i Single player dozvoljavaju AI drzave bez igraca', async () => {
  const mp = await createSimulationRecord({ name: 'MP', startYear: 2030, mode: 'multiplayer', players: TWO_PLAYERS, states: STATES });
  assert.equal(mp.mode, 'multiplayer');
  assert.equal(mp.states.find((state) => state.name === 'Gama').playerId, null);
  const sp = await createSimulationRecord({
    name: 'SP', startYear: 2030, mode: 'single_player', players: [{ name: 'Ana' }],
    states: STATES.map(({ playerIndex, ...rest }) => (rest.name === 'Alfa' ? { ...rest, playerIndex: 0 } : rest))
  });
  assert.equal(sp.mode, 'single_player');
  await assert.rejects(
    createSimulationRecord({ name: 'SP2', startYear: 2030, mode: 'single_player', players: TWO_PLAYERS, states: STATES }),
    /tačno 1 igrača/
  );
});

test('lista partija vraca mod za svaku partiju', async () => {
  const list = await (await fetch(baseUrl)).json();
  const modes = new Set(list.data.map((entry) => entry.mode));
  ['gm', 'multiplayer', 'single_player'].forEach((mode) => assert.ok(modes.has(mode), mode));
});

test('migracija jednom prepisuje single/NULL u gm i stari multiplayer u gm_multiplayer', async () => {
  await run('DELETE FROM armiskop_data_migrations WHERE id = ?;', [GAME_MODES_MIGRATION_ID]);
  const legacySingle = await run("INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('Stari GM', 2000, 2000, 1, 0, 'single');");
  const legacyMp = await run("INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('Stari MP', 2000, 2000, 1, 0, 'multiplayer');");
  await migrateGameModes(run, all);
  const modeOf = async (id) => (await all('SELECT mode FROM simulations WHERE id = ?;', [id]))[0].mode;
  assert.equal(await modeOf(legacySingle.lastID), 'gm');
  assert.equal(await modeOf(legacyMp.lastID), 'gm_multiplayer');
  const fresh = await run("INSERT INTO simulations (name, start_year, current_year, current_month, turn_number, mode) VALUES ('Novi MP', 2000, 2000, 1, 0, 'multiplayer');");
  await migrateGameModes(run, all);
  assert.equal(await modeOf(fresh.lastID), 'multiplayer');
});
