import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describeLobby, needsLobby, summarizeLobby } from '../../shared/game/lobbyStatus.js';
import { hasEnteredLobby, markLobbyEntered } from '../../frontend/src/utils/lobbyEntryUi.js';

// Cekaonica partije sa vise igraca (REQ-SW-617).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-lobby-')), 'lobby.sqlite');

const { run, initializeDatabase } = await import('../src/config/database.js');
const { default: app } = await import('../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

const CLIENT_A = 'client-aaaa-1111';
const CLIENT_B = 'client-bbbb-2222';

async function call(method, url, { playerId, clientId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (playerId) headers['X-Player-Id'] = String(playerId);
  if (clientId) headers['X-Client-Id'] = clientId;
  const response = await fetch(`${baseUrl}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

async function createGame(mode = 'gm_multiplayer') {
  const created = await call('POST', '', {
    body: { mapTemplateId: 'westeros', mode, players: [{ name: 'Ana' }, { name: 'Boris' }], stateControl: { s0: 0, s1: 1, s2: 0, s3: 1, s4: 0, s5: 1 } }
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const simulation = created.json.data;
  return { id: Number(simulation.id), ana: simulation.players[0], boris: simulation.players[1] };
}

const lobbyOf = (game, player, clientId) => call('GET', `/${game.id}/multiplayer/lobby`, { playerId: player?.id, clientId });

test('pravila cekaonice: sva sjedista sa posebnih racunara; SP bez cekaonice', () => {
  const seat = (id, present, clientKey) => ({ id, name: `S${id}`, present, isMe: false, clientKey });
  assert.equal(summarizeLobby([seat(1, true, 'a'), seat(2, false, null)]).isComplete, false);
  assert.equal(summarizeLobby([seat(1, true, 'a'), seat(2, true, 'a')]).isComplete, false, 'isti racunar na dva sjedista');
  const full = summarizeLobby([seat(1, true, 'a'), seat(2, true, 'b')]);
  assert.equal(full.isComplete, true);
  assert.equal('clientKey' in full.seats[0], false, 'oznaka racunara ne ide klijentu');
  assert.equal(summarizeLobby([]).isComplete, false);
  assert.equal(describeLobby({ total: 3, presentCount: 1, isComplete: false }), 'Ceka se jos 2 igraca (1 od 3).');
  assert.equal(describeLobby({ total: 2, presentCount: 1, isComplete: false }), 'Ceka se jos 1 igrac (1 od 2).');
  assert.equal(needsLobby({ usesSeats: true, players: [{}, {}] }), true);
  assert.equal(needsLobby({ usesSeats: true, players: [{}] }), false);
  assert.equal(needsLobby({ usesSeats: false, players: [{}, {}] }), false);
});

test('ulaz iz cekaonice se pamti po partiji i igracu dok je stranica otvorena', () => {
  assert.equal(hasEnteredLobby(5, 1), false);
  markLobbyEntered(5, 1);
  assert.equal(hasEnteredLobby('5', '1'), true);
  assert.equal(hasEnteredLobby(5, 2), false);
});

test('partija krece tek kada oba igraca zauzmu svoja sjedista; nastavak ponovo ceka', async () => {
  const game = await createGame();
  assert.equal((await call('POST', `/${game.id}/multiplayer/seats/${game.ana.id}/claim`, { clientId: CLIENT_A, body: {} })).status, 200);
  const waiting = await lobbyOf(game, game.ana, CLIENT_A);
  assert.equal(waiting.status, 200, JSON.stringify(waiting.json));
  assert.deepEqual([waiting.json.data.presentCount, waiting.json.data.total, waiting.json.data.isComplete], [1, 2, false]);
  assert.equal(waiting.json.data.seats.find((seat) => seat.id === game.ana.id).isMe, true);

  assert.equal((await call('POST', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { clientId: CLIENT_B, body: {} })).status, 200);
  assert.equal((await lobbyOf(game, game.ana, CLIENT_A)).json.data.isComplete, true);
  assert.equal((await lobbyOf(game, game.boris, CLIENT_B)).json.data.isComplete, true);

  // "Nastavi" sutradan: stara zauzimanja su istekla, pa se ponovo ceka da svi udju.
  await run('UPDATE simulation_players SET last_seen_at = 1 WHERE simulation_id = ?;', [game.id]);
  const resumed = await lobbyOf(game, null, CLIENT_A);
  assert.equal(resumed.json.data.presentCount, 1, 'moje staro sjediste je i dalje moje, Borisovo je isteklo');
  assert.equal(resumed.json.data.isComplete, false);
});

test('jedan racunar drzi samo jedno sjediste, pa ne moze sam pokrenuti partiju', async () => {
  const game = await createGame('multiplayer');
  await call('POST', `/${game.id}/multiplayer/seats/${game.ana.id}/claim`, { clientId: CLIENT_A, body: {} });
  const second = await call('POST', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { clientId: CLIENT_A, body: {} });
  assert.equal(second.status, 200);
  assert.equal(second.json.data.find((seat) => seat.id === game.ana.id).claim.state, 'free', 'prvo sjediste je oslobodjeno');
  const lobby = await lobbyOf(game, game.boris, CLIENT_A);
  assert.deepEqual([lobby.json.data.presentCount, lobby.json.data.isComplete], [1, false]);
});
