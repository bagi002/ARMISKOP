import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_PEACE_ROUNDS, buildAiCounterBody, describeNegotiationActions, resolveRoundParties
} from '../../../shared/peace/negotiationPolicy.js';

// Pregovori o miru sa kontra-ponudama (REQ-SW-609).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-peace-neg-')), 'peace.sqlite');

const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { applyPeaceNegotiationTurn } = await import('../../src/services/peace/peaceNegotiationAi.js');
const { offerToPlayer } = await import('../../src/services/premier/premierPeaceNegotiation.js');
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

const STATE = (name, playerIndex) => ({ name, type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000, ...(playerIndex === undefined ? {} : { playerIndex }) });

async function createGame(mode) {
  const players = mode === 'single_player' ? [{ name: 'Ana' }] : [{ name: 'Ana' }, { name: 'Boris' }];
  const states = mode === 'single_player' ? [STATE('Alfa', 0), STATE('Beta'), STATE('Gama')] : [STATE('Alfa', 0), STATE('Beta', 1)];
  const simulation = await createSimulationRecord({ name: `Mir ${mode}`, startYear: 2030, mode, players, states });
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  const game = { id: Number(simulation.id), ids, ana: simulation.players[0], boris: simulation.players[1] ?? null };
  const war = await call('POST', `/${game.id}/wars`, { playerId: game.ana.id, body: { name: 'Rat', sideAParticipantIds: [ids.Alfa], sideBParticipantIds: [ids.Beta] } });
  assert.equal(war.status, 201, JSON.stringify(war.json));
  const [row] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [game.id]);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [row.id]);
  return { ...game, warId: Number(row.id), participant: Object.fromEntries(participants.map((entry) => [Number(entry.state_id), Number(entry.id)])) };
}

function ceasefire(game, name = 'Primirje') {
  return { name, type: 'ceasefire', signatoryParticipantIds: [game.participant[game.ids.Alfa], game.participant[game.ids.Beta]], ceasefireDurationMonths: 12 };
}

const url = (game, rest = '') => `/${game.id}/wars/${game.warId}/peace-negotiations${rest}`;
const agreements = async (game) => all('SELECT id, name FROM simulation_war_peace_agreements WHERE war_id = ?;', [game.warId]);

test('pravila: strane runde, radnje igraca i AI kontra bez tereta', () => {
  const owners = [{ participantId: 1, stateId: 10, playerId: 5 }, { participantId: 2, stateId: 20, playerId: null }, { participantId: 3, stateId: 30, playerId: 6 }];
  const body = { signatoryParticipantIds: [1, 2], exitingParticipantIds: [3] };
  assert.deepEqual(resolveRoundParties(owners, body, new Set([20]), { playerId: 5, stateId: 10 }), { requiredPlayerIds: [6], requiredAiStateIds: [20] });
  assert.deepEqual(resolveRoundParties(owners, body, new Set([20]), { playerId: null, stateId: 20 }), { requiredPlayerIds: [5, 6], requiredAiStateIds: [] });
  const negotiation = { status: 'open', rounds: [{ roundNumber: 1, status: 'pending', senderPlayerId: 5, requiredPlayerIds: [6], approvedPlayerIds: [] }] };
  assert.deepEqual(describeNegotiationActions(negotiation, 6), { awaitingMe: true, canAccept: true, canReject: true, canCounter: true, canWithdraw: false });
  assert.equal(describeNegotiationActions(negotiation, 5).canWithdraw, true);
  const last = { ...negotiation, rounds: [{ ...negotiation.rounds[0], roundNumber: MAX_PEACE_ROUNDS }] };
  assert.equal(describeNegotiationActions(last, 6).canCounter, false, 'posljednja runda: samo prihvati ili odbij');
  const reparations = { name: 'Mir', scope: 'partial', clauses: [{ type: 'reparation', debtorParticipantId: 2 }, { type: 'disarmament', participantId: 1 }] };
  assert.deepEqual(buildAiCounterBody(reparations, { aiStateId: 20, participantIds: [2] }).clauses, [{ type: 'disarmament', participantId: 1 }]);
  const annex = { name: 'Mir', scope: 'partial', clauses: [], occupationDecisions: [{ officialStateId: 20, holderStateId: 10, decision: 'annex' }] };
  assert.equal(buildAiCounterBody(annex, { aiStateId: 20, participantIds: [2] }).scope, 'ceasefire');
  assert.equal(buildAiCounterBody({ name: 'Mir', clauses: [] }, { aiStateId: 20, participantIds: [2] }), null, 'bez tereta nema kontra');
});

test('MP: ponuda, dvije kontra-ponude i prihvatanje potpisuje mir', async () => {
  const game = await createGame('gm_multiplayer');
  const opened = await call('POST', `/${game.id}/wars/${game.warId}/peace-agreements`, { playerId: game.ana.id, body: ceasefire(game) });
  assert.equal(opened.status, 202, JSON.stringify(opened.json));
  const negotiationId = opened.json.data.negotiation.id;
  assert.deepEqual(opened.json.data.negotiation.rounds[0].requiredPlayerIds, [game.boris.id]);
  assert.equal((await call('POST', url(game, `/${negotiationId}/accept`), { playerId: game.ana.id })).status, 403, 'predlagac ne odgovara sam sebi');
  const counter = await call('POST', url(game, `/${negotiationId}/counter`), { playerId: game.boris.id, body: { body: { ...ceasefire(game, 'Duze primirje'), ceasefireDurationMonths: 24 } } });
  assert.equal(counter.status, 200, JSON.stringify(counter.json));
  assert.deepEqual(counter.json.data[0].rounds.map((round) => round.status), ['countered', 'pending']);
  await call('POST', url(game, `/${negotiationId}/counter`), { playerId: game.ana.id, body: { body: ceasefire(game, 'Srednje primirje') } });
  const accepted = await call('POST', url(game, `/${negotiationId}/accept`), { playerId: game.boris.id });
  assert.equal(accepted.json.data[0].status, 'accepted', JSON.stringify(accepted.json));
  assert.deepEqual((await agreements(game)).map((row) => row.name), ['Srednje primirje']);
});

test('MP: odbijanje i povlacenje zatvaraju pregovor; posljednja runda ne prima kontra', async () => {
  const game = await createGame('gm_multiplayer');
  const open = async () => (await call('POST', `/${game.id}/wars/${game.warId}/peace-agreements`, { playerId: game.ana.id, body: ceasefire(game) })).json.data.negotiation.id;
  const rejected = await call('POST', url(game, `/${await open()}/reject`), { playerId: game.boris.id });
  assert.equal(rejected.json.data[0].status, 'rejected');
  const withdrawn = await call('POST', url(game, `/${await open()}/withdraw`), { playerId: game.ana.id });
  assert.equal(withdrawn.json.data[0].status, 'withdrawn');
  const id = await open();
  const players = [game.boris.id, game.ana.id];
  for (let round = 1; round < MAX_PEACE_ROUNDS; round += 1) {
    const result = await call('POST', url(game, `/${id}/counter`), { playerId: players[(round - 1) % 2], body: { body: ceasefire(game, `Runda ${round + 1}`) } });
    assert.equal(result.status, 200, JSON.stringify(result.json));
  }
  const tooMany = await call('POST', url(game, `/${id}/counter`), { playerId: players[(MAX_PEACE_ROUNDS - 1) % 2], body: { body: ceasefire(game) } });
  assert.equal(tooMany.status, 409);
  assert.equal((await agreements(game)).length, 0);
});

test('zavrsen rat: otvoren pregovor zastarijeva u obracunu poteza', async () => {
  const game = await createGame('gm_multiplayer');
  await call('POST', `/${game.id}/wars/${game.warId}/peace-agreements`, { playerId: game.ana.id, body: ceasefire(game) });
  await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [game.warId]);
  const { stale } = await applyPeaceNegotiationTurn(game.id);
  assert.equal(stale.length, 1);
  const list = await call('GET', url(game), { playerId: game.ana.id });
  assert.equal(list.json.data[0].status, 'stale');
});

test('SP: igrac nudi mir AI drzavi; AI odgovara na kraju poteza istim protokolom', async () => {
  const game = await createGame('single_player');
  const body = {
    name: 'Diktirani mir', type: 'comprehensive', signatoryParticipantIds: [game.participant[game.ids.Alfa], game.participant[game.ids.Beta]],
    clauses: [{ type: 'reparation', debtorParticipantId: game.participant[game.ids.Beta], creditorParticipantId: game.participant[game.ids.Alfa], totalAmount: 100000, installmentCount: 4 }]
  };
  const opened = await call('POST', `/${game.id}/wars/${game.warId}/peace-agreements`, { playerId: game.ana.id, body });
  assert.equal(opened.status, 202, JSON.stringify(opened.json));
  assert.deepEqual(opened.json.data.negotiation.rounds[0].requiredAiStateIds, [game.ids.Beta]);
  const { answered } = await applyPeaceNegotiationTurn(game.id);
  assert.equal(answered.length, 1);
  const [negotiation] = (await call('GET', url(game), { playerId: game.ana.id })).json.data;
  const last = negotiation.rounds[negotiation.rounds.length - 1];
  if (answered[0].action === 'counter') {
    assert.equal(last.senderStateId, game.ids.Beta);
    assert.deepEqual(last.requiredPlayerIds, [game.ana.id]);
    assert.ok(!last.body.clauses.some((clause) => clause.type === 'reparation'), 'AI kontra bez reparacija');
    assert.equal(negotiation.actions.canAccept, true);
  } else {
    assert.equal(negotiation.status, 'rejected');
    assert.match(negotiation.resultMessage, /AI drzava Beta odbija/);
  }
});

test('AI premijer nudi mir drzavi igraca kao pregovor; nova ponuda ceka pauzu', async () => {
  const game = await createGame('single_player');
  const world = { stateId: game.ids.Beta, stateName: 'Beta' };
  const action = { warId: game.warId, targetId: game.ids.Alfa, targetName: 'Alfa', terms: { template: 'ceasefire', ceasefireTurns: 4 } };
  const negotiation = await offerToPlayer(game.id, world, action, 0);
  assert.equal(negotiation.status, 'open');
  assert.equal(negotiation.rounds[0].senderPlayerId, null);
  assert.deepEqual(negotiation.rounds[0].requiredPlayerIds, [game.ana.id]);
  assert.equal(await offerToPlayer(game.id, world, action, 0), 'cooldown');
  assert.equal(await offerToPlayer(game.id, world, { ...action, targetId: game.ids.Gama }, 0), null, 'drzava bez igraca dobija odluku kao do sada');
  const summary = await call('GET', `/${game.id}/multiplayer/command-summary`, { playerId: game.ana.id });
  assert.equal(summary.json.data.counts.peaceOffers, 1);
  const peace = summary.json.data.tasks.items.filter((item) => item.source === 'peace');
  assert.deepEqual(peace.map((item) => [item.urgency, item.target]), [['waiting', { type: 'peace', id: game.warId }]]);
});

test('ratni hub: lista ratova zna otvorene pregovore i ko ceka odgovor; bitke nose posljednju rundu', async () => {
  const game = await createGame('gm_multiplayer');
  await call('POST', `/${game.id}/wars/${game.warId}/peace-agreements`, { playerId: game.ana.id, body: ceasefire(game) });
  const list = await call('GET', `/${game.id}/wars`, { playerId: game.ana.id });
  const war = list.json.data.wars.find((entry) => entry.id === game.warId);
  assert.equal(war.openNegotiationCount, 1);
  assert.deepEqual(war.peaceAwaitingPlayerIds, [game.boris.id]);
  assert.equal(list.json.data.metrics.peaceWars, 1);
  const detail = await call('GET', `/${game.id}/wars/${game.warId}`, { playerId: game.ana.id });
  assert.ok(Array.isArray(detail.json.data.activeBattles));
});
