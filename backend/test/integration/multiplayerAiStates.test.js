import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildOwnerLegend } from '../../../frontend/src/utils/multiplayerOwnershipUi.js';

// Multiplayer sa AI drzavama i regresija (REQ-SW-582).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-mpai-test-')), 'mpai.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { listAiControlledStateIds } = await import('../../src/services/multiplayer/aiStateControl.js');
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

async function createBalkanMp() {
  const created = await call('POST', '', {
    body: { mapTemplateId: 'balkan-1950', mode: 'multiplayer', players: [{ name: 'Ana' }, { name: 'Boris' }], stateControl: { s0: 0, s1: 1 } }
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const simulation = created.json.data;
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  const [ana, boris] = simulation.players;
  return { id: Number(simulation.id), ids, ana, boris, simulation };
}

test('MP sa 2 igraca na Balkanu: FNR i Bugarska su igraci; republike KF i ostali susjedi su AI', async () => {
  const game = await createBalkanMp();
  const ai = await listAiControlledStateIds(game.id);
  for (const name of ['NR Rumunija', 'Kraljevina Grčka', 'NR Albanija', 'NR Srbija', 'NR Hrvatska']) {
    assert.ok(ai.has(game.ids[name]), name);
  }
  assert.ok(!ai.has(game.ids['FNR Jugoslavija']) && !ai.has(game.ids['NR Bugarska']));
  // 6 republika + Rumunija + Grcka + Albanija + Madjarska = 10 AI (REQ-SW-612).
  assert.equal(ai.size, 10);
});

test('svi spremni -> potez bez modala bitaka; spremnost se moze povuci', async () => {
  const game = await createBalkanMp();
  assert.equal((await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.ana.id })).json.data.executed, false);
  const unready = await call('DELETE', `/${game.id}/multiplayer/ready`, { playerId: game.ana.id });
  assert.equal(unready.json.data.status.players.find((player) => player.id === game.ana.id).ready, false);
  await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.ana.id });
  const done = await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.boris.id });
  assert.equal(done.json.data.executed, true);
  assert.equal(done.json.data.status.turnNumber, 1);
});

test('predlog igracu ceka igraca, predlog AI drzavi rjesava AI u obracunu', async () => {
  const game = await createBalkanMp();
  const credit = (toStateId) => call('POST', `/${game.id}/state-budget-transfers`, {
    playerId: game.ana.id,
    body: { mode: 'credit', amount: 1000, fromStateId: game.ids['FNR Jugoslavija'], toStateId, interestPercent: 5, installmentCount: 4 }
  });
  const toPlayer = await credit(game.ids['NR Bugarska']);
  assert.deepEqual(toPlayer.json.data.proposal.requiredPlayerIds, [game.boris.id]);
  assert.deepEqual(toPlayer.json.data.proposal.requiredAiStateIds, []);
  const toAi = await credit(game.ids['NR Rumunija']);
  assert.deepEqual(toAi.json.data.proposal.requiredPlayerIds, []);
  assert.deepEqual(toAi.json.data.proposal.requiredAiStateIds, [game.ids['NR Rumunija']]);
  await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.ana.id });
  await call('POST', `/${game.id}/multiplayer/ready`, { playerId: game.boris.id });
  const rows = await all('SELECT id, status FROM simulation_multiplayer_proposals WHERE simulation_id = ? ORDER BY id;', [game.id]);
  assert.equal(rows[0].status, 'pending', 'igrač još nije odgovorio');
  assert.notEqual(rows[1].status, 'pending', 'AI je odlučio u obračunu');
});

test('vlasnistvo i UN: AI drzava nije igraceva', async () => {
  const game = await createBalkanMp();
  const army = await call('POST', `/${game.id}/armies`, { playerId: game.ana.id, body: { stateId: game.ids['NR Rumunija'], name: 'X' } });
  assert.equal(army.status, 403);
  const vote = await call('POST', `/${game.id}/un/resolutions/1/votes`, { playerId: game.ana.id, body: { voterStateId: game.ids['NR Albanija'], vote: 'yes' } });
  assert.equal(vote.status, 403);
});

test('stari nacin kreiranja (drzave + playerIndex) i dalje pravi MP sa AI drzavama', async () => {
  const simulation = await createSimulationRecord({
    name: 'Stari MP', startYear: 2030, mode: 'multiplayer', players: [{ name: 'A' }, { name: 'B' }],
    states: [
      { name: 'Jedan', type: 'standard', startingBudgetEur: 1000, territoryKm2: 20000, playerIndex: 0 },
      { name: 'Dva', type: 'standard', startingBudgetEur: 1000, territoryKm2: 20000, playerIndex: 1 },
      { name: 'Tri', type: 'standard', startingBudgetEur: 1000, territoryKm2: 20000 }
    ]
  });
  assert.equal((await listAiControlledStateIds(Number(simulation.id))).size, 1);
});

test('legenda vlasnika na mapi', () => {
  const players = [{ id: 1, name: 'Ana', color: '#111111' }, { id: 2, name: 'Boris', color: '#222222' }];
  assert.deepEqual(buildOwnerLegend({ usesSeats: false, players }), []);
  // GM (showAiStates): AI stavka ostaje; SP/MP (REQ-SW-604) je nema.
  assert.deepEqual(
    buildOwnerLegend({ usesSeats: true, players, hasAiStates: true, playerId: 1, showAiStates: true }).map((entry) => entry.label),
    ['Ana (ti)', 'Boris', 'AI države']
  );
  assert.deepEqual(
    buildOwnerLegend({ usesSeats: true, players, hasAiStates: true, playerId: 1, showAiStates: false }).map((entry) => entry.label),
    ['Ana (ti)', 'Boris']
  );
  assert.equal(buildOwnerLegend({ usesSeats: true, players, hasAiStates: false }).length, 2);
});
