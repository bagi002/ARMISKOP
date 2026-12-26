import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildOwnership,
  buildOwnershipPredicates,
  describeProposalWaiting,
  resolvePlayCapabilities
} from '../../../frontend/src/utils/multiplayerOwnershipUi.js';

// Sloj "igraj kao drzava" (REQ-SW-573): single_player fixture sa jednom drzavom igraca i AI drzavama.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-play-test-')), 'play.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
// Dinamicki: staticki import bi otvorio pravu bazu prije nego sto je gore postavljena testna.
const { authorizeMultiplayerRequest } = await import('../../src/services/multiplayer/authorizationRules.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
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

async function createSinglePlayer() {
  const simulation = await createSimulationRecord({
    name: 'SP fixture',
    startYear: 2030,
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    states: [
      { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
      { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000 },
      { name: 'Gama', type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000 }
    ]
  });
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));
  return { simulation, id: Number(simulation.id), byName, ana: simulation.players[0] };
}

test('sposobnosti partije po modu: GM ima alate, modovi sa sjedistima nemaju', () => {
  assert.deepEqual(resolvePlayCapabilities('gm'), { usesSeats: false, canUseGmTools: true, usesReadyTurn: false, autoSeat: false });
  assert.deepEqual(resolvePlayCapabilities('single'), { usesSeats: false, canUseGmTools: true, usesReadyTurn: false, autoSeat: false });
  for (const mode of ['gm_multiplayer', 'single_player', 'multiplayer']) {
    assert.deepEqual(resolvePlayCapabilities(mode, { id: 1 }), { usesSeats: true, canUseGmTools: false, usesReadyTurn: true, autoSeat: mode === 'single_player' });
  }
});

test('single_player: ownsState je false za AI drzave, true za svoju', async () => {
  const sp = await createSinglePlayer();
  const ownership = buildOwnership(sp.simulation);
  assert.equal(ownership.mode, 'single_player');
  const own = buildOwnershipPredicates(ownership, sp.ana);
  assert.equal(own.ownsState(sp.byName.Alfa.id), true);
  assert.equal(own.ownsState(sp.byName.Beta.id), false);
  assert.equal(own.ownsState(sp.byName.Gama.id), false);
  assert.equal(own.ownedByOtherPlayer(sp.byName.Beta.id), false, 'AI država nije drugi igrač');
  const noSeat = buildOwnershipPredicates(ownership, null);
  assert.equal(noSeat.ownsState(sp.byName.Alfa.id), false);
  const gm = buildOwnershipPredicates({ ...ownership, mode: 'gm' }, null);
  assert.equal(gm.ownsState(sp.byName.Beta.id), true);
});

test('single_player: GM endpointi i tudje drzave vracaju 403, svoja drzava prolazi', async () => {
  const sp = await createSinglePlayer();
  const gmTool = await call('DELETE', `/${sp.id}/states/${sp.byName.Beta.id}`, { playerId: sp.ana.id });
  assert.equal(gmTool.status, 403);
  assert.match(gmTool.json.message, /GM alati su isključeni u ovoj partiji/);
  const rules = await call('PUT', `/${sp.id}/battle-rules`, { playerId: sp.ana.id, body: {} });
  assert.equal(rules.status, 403);
  const policy = await call('PUT', `/${sp.id}/market/policy`, { playerId: sp.ana.id, body: {} });
  assert.equal(policy.status, 403);
  const manualTurn = await call('POST', `/${sp.id}/next-turn`, { playerId: sp.ana.id, body: {} });
  assert.equal(manualTurn.status, 403);
  const aiArmy = await call('POST', `/${sp.id}/armies`, { playerId: sp.ana.id, body: { stateId: sp.byName.Beta.id, name: 'Tudja' } });
  assert.equal(aiArmy.status, 403);
  const ownArmy = await call('POST', `/${sp.id}/armies`, { playerId: sp.ana.id, body: { stateId: sp.byName.Alfa.id, name: 'Prva' } });
  assert.notEqual(ownArmy.status, 403);
});

test('poruke zabrane su neutralne, a GM sjediste je prikljucak za zaobilazenje', async () => {
  const denial = await authorizeMultiplayerRequest({ method: 'POST', path: '/nepoznato', simulationId: 1, player: { id: 1 } });
  assert.equal(denial, 'Ova radnja nije dozvoljena u ovoj partiji.');
  const turn = await authorizeMultiplayerRequest({ method: 'POST', path: '/next-turn', simulationId: 1, player: { id: 1 } });
  assert.doesNotMatch(turn, /multiplayer/i);
  const gmSeat = await authorizeMultiplayerRequest({ method: 'DELETE', path: '/states/4', simulationId: 1, player: { id: 1, isGm: true } });
  assert.equal(gmSeat, null);
});

test('isAiState i inbox: AI drzava je oznacena i ceka sledeci potez (REQ-SW-574)', async () => {
  const sp = await createSinglePlayer();
  const predicates = buildOwnershipPredicates(buildOwnership(sp.simulation), sp.ana);
  assert.equal(predicates.isAiState(sp.byName.Beta.id), true);
  assert.equal(predicates.isAiState(sp.byName.Alfa.id), false);
  const gmMp = buildOwnershipPredicates({ ...buildOwnership(sp.simulation), mode: 'gm_multiplayer' }, sp.ana);
  assert.equal(gmMp.isAiState(sp.byName.Beta.id), false);
  const waiting = describeProposalWaiting({
    requiredPlayerIds: [], approvedPlayerIds: [], requiredAiStates: [{ id: 2, name: 'Beta', approved: false }, { id: 3, name: 'Gama', approved: true }]
  }, []);
  assert.equal(waiting, 'Beta (AI, sljedeći potez)');
});
