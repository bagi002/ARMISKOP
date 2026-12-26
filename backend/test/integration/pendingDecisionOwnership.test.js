import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Red odluka samo za moje drzave (REQ-SW-575).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-queue-test-')), 'queue.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createPendingDecision, getOpenPendingDecisionsForSimulation } = await import('../../src/services/government/pendingDecisionService.js');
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

const STATES = [
  { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
  { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000, playerIndex: 1 },
  { name: 'Gama', type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000, playerIndex: 0 }
];

function decisionFor(simulationId, stateId, name) {
  return createPendingDecision({
    simulationId, stateId, post: 'premier', optionKey: 'premier.war', kind: 'declare_war',
    payload: { targetId: stateId, targetName: name, stateName: name }, summary: `Odluka ${name}`, visibleTurn: 0
  });
}

async function createGame(mode) {
  const gm = mode === 'gm';
  const simulation = await createSimulationRecord({
    name: `Red ${mode}`, startYear: 2030, mode,
    players: gm ? [] : [{ name: 'Ana' }, { name: 'Boris' }],
    states: gm ? STATES.map(({ playerIndex, ...rest }) => rest) : STATES
  });
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  for (const name of ['Alfa', 'Beta', 'Gama']) await decisionFor(simulation.id, ids[name], name);
  const [ana, boris] = simulation.players;
  return { id: Number(simulation.id), ids, ana, boris };
}

test('igrac u redu vidi samo odluke svojih drzava', async () => {
  const game = await createGame('gm_multiplayer');
  const ana = await call('GET', `/${game.id}/pending-decisions/open`, { playerId: game.ana.id });
  assert.equal(ana.status, 200);
  assert.deepEqual(ana.json.data.pending.map((entry) => entry.stateId).sort(), [game.ids.Alfa, game.ids.Gama].sort());
  const boris = await call('GET', `/${game.id}/pending-decisions/open`, { playerId: game.boris.id });
  assert.deepEqual(boris.json.data.pending.map((entry) => entry.stateId), [game.ids.Beta]);
  const noSeat = await call('GET', `/${game.id}/pending-decisions/open`);
  assert.equal(noSeat.status, 403);
});

test('odgovor na odluku tudje drzave vraca 403', async () => {
  const game = await createGame('gm_multiplayer');
  const [beta] = (await call('GET', `/${game.id}/pending-decisions/open`, { playerId: game.boris.id })).json.data.pending;
  for (const action of ['confirm', 'reject', 'defer']) {
    const response = await call('POST', `/${game.id}/states/${game.ids.Beta}/government/pending-decisions/${beta.id}/${action}`, { playerId: game.ana.id, body: {} });
    assert.equal(response.status, 403, action);
  }
  const own = await call('POST', `/${game.id}/states/${game.ids.Beta}/government/pending-decisions/${beta.id}/reject`, { playerId: game.boris.id, body: {} });
  assert.equal(own.status, 200, JSON.stringify(own.json));
});

test('GM partija i GM sjediste vide sve odluke', async () => {
  const gm = await createGame('gm');
  const all = await call('GET', `/${gm.id}/pending-decisions/open`);
  assert.equal(all.json.data.pending.length, 3);
  const game = await createGame('gm_multiplayer');
  const seat = await getOpenPendingDecisionsForSimulation(game.id, { player: { id: 999, isGm: true } });
  assert.equal(seat.pending.length, 3);
});
