import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SEAT_TIMEOUT_MS, describeSeatClaim, isValidClientId, resolveSeatClaim } from '../../shared/game/seatClaim.js';

// Zauzimanje sjedista (REQ-SW-583).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-seat-test-')), 'seat.sqlite');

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

async function createGame() {
  const created = await call('POST', '', {
    body: { mapTemplateId: 'westeros', mode: 'gm_multiplayer', players: [{ name: 'Ana' }, { name: 'Boris' }], stateControl: { s0: 0, s1: 1, s2: 0, s3: 1, s4: 0, s5: 1 } }
  });
  const simulation = created.json.data;
  return { id: Number(simulation.id), ana: simulation.players[0], boris: simulation.players[1] };
}

test('pravila zauzetosti: slobodno, moje, zauzeto, isteklo poslije 30 s', () => {
  const now = 1_000_000;
  assert.deepEqual(resolveSeatClaim(null, CLIENT_A, now), { state: 'free', secondsAgo: null });
  assert.equal(resolveSeatClaim({ claimedClientId: CLIENT_A, lastSeenAt: now - 5000 }, CLIENT_A, now).state, 'mine');
  assert.deepEqual(resolveSeatClaim({ claimedClientId: CLIENT_A, lastSeenAt: now - 5000 }, CLIENT_B, now), { state: 'busy', secondsAgo: 5 });
  assert.equal(resolveSeatClaim({ claimedClientId: CLIENT_A, lastSeenAt: now - SEAT_TIMEOUT_MS }, CLIENT_B, now).state, 'free');
  assert.equal(describeSeatClaim({ state: 'busy', secondsAgo: 7 }), 'Zauzeto (aktivan prije 7 s)');
  assert.equal(isValidClientId('kratak'), false);
  assert.equal(isValidClientId(CLIENT_A), true);
});

test('drugi klijent vidi aktivno sjediste i mora potvrditi preuzimanje; prvi saznaje da ga je izgubio', async () => {
  const game = await createGame();
  const claimA = await call('POST', `/${game.id}/multiplayer/seats/${game.ana.id}/claim`, { clientId: CLIENT_A, body: {} });
  assert.equal(claimA.status, 200, JSON.stringify(claimA.json));
  const seatsB = await call('GET', `/${game.id}/multiplayer/seats`, { clientId: CLIENT_B });
  assert.equal(seatsB.json.data.find((seat) => seat.id === game.ana.id).claim.state, 'busy');
  assert.equal(seatsB.json.data.find((seat) => seat.id === game.boris.id).claim.state, 'free');
  const blocked = await call('POST', `/${game.id}/multiplayer/seats/${game.ana.id}/claim`, { clientId: CLIENT_B, body: {} });
  assert.equal(blocked.status, 409);
  assert.equal(blocked.json.code, 'seat_busy');
  const forced = await call('POST', `/${game.id}/multiplayer/seats/${game.ana.id}/claim`, { clientId: CLIENT_B, body: { force: true } });
  assert.equal(forced.status, 200);
  const statusA = await call('GET', `/${game.id}/multiplayer/status`, { playerId: game.ana.id, clientId: CLIENT_A });
  assert.equal(statusA.json.data.seat.state, 'busy', 'prvi klijent vidi da je sjediste preuzeto');
  const statusB = await call('GET', `/${game.id}/multiplayer/status`, { playerId: game.ana.id, clientId: CLIENT_B });
  assert.equal(statusB.json.data.seat.state, 'mine');
});

test('napusteno sjediste je slobodno poslije 30 s; "Promeni" oslobadja sjediste; bez naloga', async () => {
  const game = await createGame();
  await call('POST', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { clientId: CLIENT_A, body: {} });
  await run('UPDATE simulation_players SET last_seen_at = ? WHERE id = ?;', [Date.now() - SEAT_TIMEOUT_MS - 1000, game.boris.id]);
  const seats = await call('GET', `/${game.id}/multiplayer/seats`, { clientId: CLIENT_B });
  assert.equal(seats.json.data.find((seat) => seat.id === game.boris.id).claim.state, 'free');
  assert.equal((await call('POST', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { clientId: CLIENT_B, body: {} })).status, 200);
  const released = await call('DELETE', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { clientId: CLIENT_B });
  assert.equal(released.json.data.find((seat) => seat.id === game.boris.id).claim.state, 'free');
  assert.equal((await call('POST', `/${game.id}/multiplayer/seats/${game.boris.id}/claim`, { body: {} })).status, 400, 'bez X-Client-Id');
});

test('heartbeat: status obnavlja zauzimanje i zauzima slobodno sjediste', async () => {
  const game = await createGame();
  const status = await call('GET', `/${game.id}/multiplayer/status`, { playerId: game.ana.id, clientId: CLIENT_A });
  assert.equal(status.json.data.seat.state, 'mine');
  const seats = await call('GET', `/${game.id}/multiplayer/seats`, { clientId: CLIENT_B });
  assert.equal(seats.json.data.find((seat) => seat.id === game.ana.id).claim.state, 'busy');
});

test('klijent ima stabilnu nasumicnu oznaku i bez localStorage-a', async () => {
  const { readClientId } = await import('../../frontend/src/utils/multiplayerSeat.js');
  const first = readClientId();
  assert.equal(isValidClientId(first), true);
  assert.equal(readClientId(), first);
});
