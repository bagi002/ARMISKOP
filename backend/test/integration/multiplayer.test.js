import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-mp-test-')), 'mp.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const STATES = [
  { name: 'Alfa', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000, playerIndex: 0 },
  { name: 'Beta', type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000, playerIndex: 1 },
  { name: 'Gama', type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000, playerIndex: 0 }
];

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function call(method, url, { playerId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (playerId) headers['X-Player-Id'] = String(playerId);
  const response = await fetch(`${baseUrl}${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

async function createMultiplayer() {
  const simulation = await createSimulationRecord({
    name: 'MP test',
    startYear: 2030,
    mode: 'gm_multiplayer',
    players: [{ name: 'Ana' }, { name: 'Boris' }],
    states: STATES
  });
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));
  const [ana, boris] = simulation.players;
  return { id: Number(simulation.id), byName, ana, boris };
}

test('kreiranje multiplayer simulacije trazi igraca za svaku drzavu', async () => {
  await assert.rejects(
    createSimulationRecord({ name: 'X', startYear: 2030, mode: 'gm_multiplayer', players: [{ name: 'A' }, { name: 'B' }], states: STATES.map(({ playerIndex, ...rest }) => rest) }),
    /mora biti dodijeljena/
  );
  await assert.rejects(
    createSimulationRecord({ name: 'X', startYear: 2030, mode: 'gm_multiplayer', players: [{ name: 'A' }, { name: 'B' }], states: STATES.map((state) => ({ ...state, playerIndex: 0 })) }),
    /nema nijednu državu/
  );
  const sim = await createMultiplayer();
  assert.equal(sim.byName.Alfa.playerId, sim.ana.id);
  assert.equal(sim.byName.Beta.playerId, sim.boris.id);
});

test('obicna simulacija ostaje bez igraca i bez ogranicenja', async () => {
  const simulation = await createSimulationRecord({ name: 'Solo', startYear: 2030, states: STATES });
  assert.equal(simulation.mode, 'gm');
  assert.deepEqual(simulation.players, []);
  const response = await call('POST', `/${simulation.id}/state-budget-transfers`, {
    body: { mode: 'grant', amount: 10, fromStateId: simulation.states[0].id, toStateId: simulation.states[1].id }
  });
  assert.equal(response.status, 201);
});

test('igrac menja samo svoje drzave, a GM alati su iskljuceni', async () => {
  const sim = await createMultiplayer();
  const noPlayer = await call('POST', `/${sim.id}/armies`, { body: { stateId: sim.byName.Alfa.id, name: 'Prva' } });
  assert.equal(noPlayer.status, 403);
  const foreign = await call('POST', `/${sim.id}/armies`, { playerId: sim.boris.id, body: { stateId: sim.byName.Alfa.id, name: 'Prva' } });
  assert.equal(foreign.status, 403);
  const own = await call('POST', `/${sim.id}/armies`, { playerId: sim.ana.id, body: { stateId: sim.byName.Alfa.id, name: 'Prva' } });
  assert.notEqual(own.status, 403);
  const gm = await call('DELETE', `/${sim.id}/states/${sim.byName.Beta.id}`, { playerId: sim.boris.id });
  assert.equal(gm.status, 403);
  assert.match(gm.json.message, /GM alati/);
  const manualTurn = await call('POST', `/${sim.id}/next-turn`, { playerId: sim.ana.id, body: {} });
  assert.equal(manualTurn.status, 403);
  const vote = await call('POST', `/${sim.id}/un/resolutions/1/votes`, { playerId: sim.ana.id, body: { voterStateId: sim.byName.Beta.id, vote: 'yes' } });
  assert.equal(vote.status, 403);
});

test('kredit tudjoj drzavi ceka pristanak, grant ide direktno', async () => {
  const sim = await createMultiplayer();
  const grant = await call('POST', `/${sim.id}/state-budget-transfers`, {
    playerId: sim.ana.id,
    body: { mode: 'grant', amount: 100, fromStateId: sim.byName.Alfa.id, toStateId: sim.byName.Beta.id }
  });
  assert.equal(grant.status, 201);
  const credit = await call('POST', `/${sim.id}/state-budget-transfers`, {
    playerId: sim.ana.id,
    body: { mode: 'credit', amount: 1000, fromStateId: sim.byName.Alfa.id, toStateId: sim.byName.Beta.id, interestPercent: 5, installmentCount: 4 }
  });
  assert.equal(credit.status, 202);
  const proposalId = credit.json.data.proposal.id;
  const selfAccept = await call('POST', `/${sim.id}/multiplayer/proposals/${proposalId}/accept`, { playerId: sim.ana.id });
  assert.equal(selfAccept.status, 403);
  const accepted = await call('POST', `/${sim.id}/multiplayer/proposals/${proposalId}/accept`, { playerId: sim.boris.id });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.json.data.status, 'accepted');
  const transfers = await all("SELECT transfer_mode AS mode FROM simulation_state_budget_transfers WHERE simulation_id = ? ORDER BY id;", [sim.id]);
  assert.deepEqual(transfers.map((row) => row.mode), ['grant', 'credit']);
});

test('potez se izvrsava tek kada su svi igraci spremni', async () => {
  const sim = await createMultiplayer();
  const first = await call('POST', `/${sim.id}/multiplayer/ready`, { playerId: sim.ana.id });
  assert.equal(first.status, 200);
  assert.equal(first.json.data.executed, false);
  const unready = await call('DELETE', `/${sim.id}/multiplayer/ready`, { playerId: sim.ana.id });
  assert.equal(unready.json.data.status.players.find((player) => player.id === sim.ana.id).ready, false);
  await call('POST', `/${sim.id}/multiplayer/ready`, { playerId: sim.ana.id });
  const second = await call('POST', `/${sim.id}/multiplayer/ready`, { playerId: sim.boris.id });
  assert.equal(second.status, 200, JSON.stringify(second.json));
  assert.equal(second.json.data.executed, true);
  assert.equal(second.json.data.status.turnNumber, 1);
  assert.equal(second.json.data.status.allReady, false);
});

test('saveznik drugog igraca ulazi u rat tek uz njegov pristanak', async () => {
  const simulation = await createSimulationRecord({
    name: 'MP rat',
    startYear: 2030,
    mode: 'gm_multiplayer',
    players: [{ name: 'Ana' }, { name: 'Boris' }],
    states: [...STATES, { name: 'Delta', type: 'standard', startingBudgetEur: 1000, territoryKm2: 5000, playerIndex: 1 }]
  });
  const id = Number(simulation.id);
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state.id]));
  const [ana, boris] = simulation.players;
  const foreignSide = await call('POST', `/${id}/wars`, {
    playerId: ana.id,
    body: { name: 'Rat', sideAParticipantIds: [byName.Alfa, byName.Delta], sideBParticipantIds: [byName.Beta] }
  });
  assert.equal(foreignSide.status, 403);
  const war = await call('POST', `/${id}/wars`, {
    playerId: ana.id,
    body: { name: 'Rat', sideAParticipantIds: [byName.Alfa], sideBParticipantIds: [byName.Beta] }
  });
  assert.equal(war.status, 201, JSON.stringify(war.json));
  const [warRow] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [id]);
  const ally = await call('POST', `/${id}/wars/${warRow.id}/participants`, {
    playerId: ana.id,
    body: { side: 'A', participantIds: [byName.Delta] }
  });
  assert.equal(ally.status, 202);
  const accepted = await call('POST', `/${id}/multiplayer/proposals/${ally.json.data.proposal.id}/accept`, { playerId: boris.id });
  assert.equal(accepted.json.data.status, 'accepted', JSON.stringify(accepted.json));
  const own = await call('POST', `/${id}/wars/${warRow.id}/participants`, {
    playerId: ana.id,
    body: { side: 'A', participantIds: [byName.Gama] }
  });
  assert.equal(own.status, 201, JSON.stringify(own.json));
});
