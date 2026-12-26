import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Diplomatija za vlasnika drzave (REQ-SW-576).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-dipl-test-')), 'dipl.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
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

function state(name, playerIndex) {
  return { name, type: 'standard', startingBudgetEur: 500000, territoryKm2: 30000, ...(playerIndex === undefined ? {} : { playerIndex }) };
}

async function createGame(mode, states, players) {
  const simulation = await createSimulationRecord({ name: `Dipl ${mode}`, startYear: 2030, mode, players, states });
  const ids = Object.fromEntries(simulation.states.map((entry) => [entry.name, Number(entry.id)]));
  return { id: Number(simulation.id), ids, players: simulation.players };
}

const offerBody = (fromStateId, toStateId, kind = 'non_aggression') => ({ fromStateId, toStateId, kind, terms: { durationTurns: 10 } });

async function pendingOffer(simulationId) {
  const [row] = await all("SELECT id FROM simulation_treaty_offers WHERE simulation_id = ? AND status = 'pending' ORDER BY id DESC;", [simulationId]);
  return Number(row.id);
}

test('vlasnik salje ponudu i odgovara na ponudu svojoj drzavi; tudji igrac dobija 403', async () => {
  const game = await createGame('gm_multiplayer', [state('Alfa', 0), state('Beta', 1), state('Gama', 0)], [{ name: 'Ana' }, { name: 'Boris' }]);
  const [ana, boris] = game.players;
  const foreignSender = await call('POST', `/${game.id}/diplomacy/offers`, { playerId: ana.id, body: offerBody(game.ids.Beta, game.ids.Alfa) });
  assert.equal(foreignSender.status, 403);
  const sent = await call('POST', `/${game.id}/diplomacy/offers`, { playerId: ana.id, body: offerBody(game.ids.Alfa, game.ids.Beta) });
  assert.equal(sent.status, 200, JSON.stringify(sent.json));
  const offerId = await pendingOffer(game.id);
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${offerId}/accept`, { playerId: ana.id })).status, 403, 'posiljalac ne prihvata sam');
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${offerId}/reject`, { playerId: ana.id })).status, 403);
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${offerId}/withdraw`, { playerId: boris.id })).status, 403, 'primalac ne povlaci');
  const accepted = await call('POST', `/${game.id}/diplomacy/offers/${offerId}/accept`, { playerId: boris.id });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.json));

  await call('POST', `/${game.id}/diplomacy/offers`, { playerId: ana.id, body: offerBody(game.ids.Gama, game.ids.Beta, 'alliance') });
  const allianceOffer = await pendingOffer(game.id);
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${allianceOffer}/withdraw`, { playerId: ana.id })).status, 200);
});

test('raskid saveza najavljuje samo strana sporazuma koja je moja', async () => {
  const game = await createGame('gm_multiplayer', [state('Alfa', 0), state('Beta', 1), state('Gama', 0)], [{ name: 'Ana' }, { name: 'Boris' }]);
  const [ana, boris] = game.players;
  await call('POST', `/${game.id}/diplomacy/offers`, { playerId: ana.id, body: offerBody(game.ids.Alfa, game.ids.Beta, 'alliance') });
  await call('POST', `/${game.id}/diplomacy/offers/${await pendingOffer(game.id)}/accept`, { playerId: boris.id });
  const [treaty] = await all("SELECT id FROM simulation_treaties WHERE simulation_id = ? AND kind = 'alliance';", [game.id]);
  const foreign = await call('POST', `/${game.id}/diplomacy/treaties/${treaty.id}/cancel`, { playerId: boris.id, body: { stateId: game.ids.Alfa } });
  assert.equal(foreign.status, 403);
  const outsider = await call('POST', `/${game.id}/diplomacy/treaties/${treaty.id}/cancel`, { playerId: ana.id, body: { stateId: game.ids.Gama } });
  assert.equal(outsider.status, 403);
  const own = await call('POST', `/${game.id}/diplomacy/treaties/${treaty.id}/cancel`, { playerId: boris.id, body: { stateId: game.ids.Beta } });
  assert.equal(own.status, 200, JSON.stringify(own.json));
});

test('ponuda AI drzavi dobija odgovor u sledecem obracunu', async () => {
  const game = await createGame('single_player', [state('Alfa', 0), state('Beta')], [{ name: 'Ana' }]);
  const [ana] = game.players;
  const sent = await call('POST', `/${game.id}/diplomacy/offers`, { playerId: ana.id, body: offerBody(game.ids.Alfa, game.ids.Beta) });
  assert.equal(sent.status, 200, JSON.stringify(sent.json));
  const offerId = await pendingOffer(game.id);
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${offerId}/accept`, { playerId: ana.id })).status, 403, 'igrac ne odgovara umjesto AI');
  await applyAiStateTurn(game.id);
  const [offer] = await all('SELECT status FROM simulation_treaty_offers WHERE id = ?;', [offerId]);
  assert.ok(['accepted', 'rejected'].includes(offer.status), offer.status);
});

test('GM partija radi sve diplomatske radnje kao ranije', async () => {
  const game = await createGame('gm', [state('Alfa'), state('Beta')], []);
  const sent = await call('POST', `/${game.id}/diplomacy/offers`, { body: offerBody(game.ids.Alfa, game.ids.Beta) });
  assert.equal(sent.status, 200);
  assert.equal((await call('POST', `/${game.id}/diplomacy/offers/${await pendingOffer(game.id)}/accept`)).status, 200);
});

test('javni pregled izostavlja ponude i događaje i vraća sklopljene sporazume', async () => {
  const game = await createGame('gm', [state('Alfa'), state('Beta'), state('Gama')], []);
  const { Alfa, Beta, Gama } = game.ids;
  await call('POST', `/${game.id}/diplomacy/offers`, { body: offerBody(Alfa, Beta) });
  await call('POST', `/${game.id}/diplomacy/offers/${await pendingOffer(game.id)}/accept`);
  await call('POST', `/${game.id}/diplomacy/offers`, { body: offerBody(Beta, Gama) });
  const { status, json } = await call('GET', `/${game.id}/diplomacy?view=public`);
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(json.data).sort(), ['relations', 'states', 'treaties', 'turnNumber']);
  assert.deepEqual(json.data.treaties.map(({ stateAId, stateBId, status }) => [stateAId, stateBId, status]), [[Alfa, Beta, 'active']]);
  const legacy = await call('GET', `/${game.id}/diplomacy`);
  assert.equal(legacy.json.data.offers.length, 1);
});
