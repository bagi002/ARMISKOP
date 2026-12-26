import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildOwnership, buildOwnershipPredicates, resolvePlayCapabilities } from '../../../frontend/src/utils/multiplayerOwnershipUi.js';

// GM multiplayer (REQ-SW-581): danasnji multiplayer pod imenom gm_multiplayer, kroz sve nove tokove (US-03..US-10).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-gmmp-test-')), 'gmmp.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { listAiControlledStateIds } = await import('../../src/services/multiplayer/aiStateControl.js');
const { applyAiStateTurn } = await import('../../src/services/multiplayer/aiStateTurnService.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function call(method, url, { playerId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (playerId) headers['X-Player-Id'] = String(playerId);
  const response = await fetch(`${baseUrl}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

async function createGame() {
  const created = await call('POST', '', {
    body: { mapTemplateId: 'westeros', mode: 'gm_multiplayer', players: [{ name: 'Ana' }, { name: 'Boris' }], stateControl: { s0: 0, s1: 1, s2: 0, s3: 1, s4: 0, s5: 1 } }
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const simulation = created.json.data;
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  const [ana, boris] = simulation.players;
  return { id: Number(simulation.id), ids, ana, boris, simulation };
}

test('GM multiplayer iz nove igre: igraci dijele sve drzave, nema AI drzava ni GM alata', async () => {
  const game = await createGame();
  assert.equal(game.simulation.mode, 'gm_multiplayer');
  assert.equal((await listAiControlledStateIds(game.id)).size, 0);
  assert.deepEqual(await applyAiStateTurn(game.id), { proposals: [], decisions: [] });
  const mandates = await all('SELECT COUNT(*) AS n FROM simulation_mandates WHERE simulation_id = ? AND enabled = 1;', [game.id]);
  assert.equal(Number(mandates[0].n), 0, 'nijedna država nema AI mandat');
  const capabilities = resolvePlayCapabilities('gm_multiplayer', game.ana);
  assert.deepEqual(capabilities, { usesSeats: true, canUseGmTools: false, usesReadyTurn: true, autoSeat: false });
});

test('vlasnistvo, GM alati i rucni potez su zakljucani kao ranije', async () => {
  const game = await createGame();
  const foreign = await call('POST', `/${game.id}/armies`, { playerId: game.ana.id, body: { stateId: game.ids['Zapadne Zemlje'], name: 'X' } });
  assert.equal(foreign.status, 403);
  const own = await call('POST', `/${game.id}/armies`, { playerId: game.ana.id, body: { stateId: game.ids['Riječne Zemlje'], name: 'Druga' } });
  assert.notEqual(own.status, 403);
  for (const [method, url] of [['DELETE', `/states/${game.ids['Zapadne Zemlje']}`], ['PUT', '/battle-rules'], ['PUT', '/market/policy'], ['POST', '/next-turn']]) {
    assert.equal((await call(method, `/${game.id}${url}`, { playerId: game.boris.id, body: {} })).status, 403, `${method} ${url}`);
  }
});

test('potez krece tek kada su svi spremni; predlozi i diplomatija idu izmedju igraca', async () => {
  const game = await createGame();
  const credit = await call('POST', `/${game.id}/state-budget-transfers`, {
    playerId: game.ana.id,
    body: { mode: 'credit', amount: 1000, fromStateId: game.ids['Kraljevstvo Sjevera'], toStateId: game.ids['Zapadne Zemlje'], interestPercent: 5, installmentCount: 4 }
  });
  assert.equal(credit.status, 202);
  assert.deepEqual(credit.json.data.proposal.requiredAiStateIds, []);
  assert.deepEqual(credit.json.data.proposal.requiredPlayerIds, [game.boris.id]);
  const offer = await call('POST', `/${game.id}/diplomacy/offers`, {
    playerId: game.ana.id, body: { fromStateId: game.ids['Kraljevstvo Sjevera'], toStateId: game.ids['Zapadne Zemlje'], kind: 'trade', terms: { durationTurns: 10 } }
  });
  assert.equal(offer.status, 200);
  const first = await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.ana.id });
  assert.equal(first.json.data.executed, false);
  const second = await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.boris.id });
  assert.equal(second.json.data.executed, true);
  assert.equal(second.json.data.status.turnNumber, 1);
  const pendingOffers = await all("SELECT status FROM simulation_treaty_offers WHERE simulation_id = ?;", [game.id]);
  assert.ok(pendingOffers.some((row) => row.status === 'pending'), 'ponudu drugom igraču ne rješava AI');
  for (const player of [game.ana, game.boris]) {
    assert.equal((await call('GET', `/${game.id}/pending-decisions/open`, { playerId: player.id })).status, 200);
  }
});

test('UI: cip vlasnika pokazuje igraca, a AI drzava ne postoji', async () => {
  const game = await createGame();
  const predicates = buildOwnershipPredicates(buildOwnership(game.simulation), game.ana);
  assert.equal(predicates.stateOwner(game.ids['Zapadne Zemlje']).name, 'Boris');
  assert.equal(predicates.stateOwner(game.ids['Riječne Zemlje']).name, 'Ana');
  assert.equal(predicates.isAiState(game.ids['Zapadne Zemlje']), false);
  assert.equal(predicates.ownedByOtherPlayer(game.ids['Zapadne Zemlje']), true);
  const gm = buildOwnershipPredicates({ ...buildOwnership(game.simulation), mode: 'gm' }, null);
  assert.equal(gm.stateOwner(game.ids['Zapadne Zemlje']), null);
});
