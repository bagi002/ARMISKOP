import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, pendingId, run, setRelationValue } from '../helpers/unificationTestHarness.js';

// Ujedinjenje u modovima igre i zastita od duha drzave (REQ-SW-643).
const { default: app } = await import('../../src/app.js');
const { createUnificationOffer } = await import('../../src/services/diplomacy/unificationService.js');
const { applyUnificationTurn } = await import('../../src/services/diplomacy/unificationTurnService.js');
const { getMultiplayerStatus } = await import('../../src/services/multiplayer/multiplayerTurnService.js');
const { listAiControlledStateIds } = await import('../../src/services/multiplayer/aiStateControl.js');

const server = app.listen(0);
test.after(() => server.close());

async function call(method, url, playerId, body) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/simulations${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(playerId ? { 'X-Player-Id': String(playerId) } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, json: await response.json() };
}

test('multiplayer: odgovara pripajana strana, domacin-igrac ostaje, a igrac bez drzave se ne ceka', async () => {
  const { simulationId, id, game } = await createWorld({ mode: 'multiplayer', players: [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }] });
  const [ana, boris] = game.players.map((player) => player.id);
  const base = `/${simulationId}/diplomacy/unifications`;
  assert.equal((await call('POST', base, boris, { fromStateId: id.A, toStateId: id.B })).status, 403);
  const sent = await call('POST', base, ana, { fromStateId: id.A, toStateId: id.B });
  assert.equal(sent.status, 200, JSON.stringify(sent.json));
  const offerId = sent.json.data.unifications[0].id;
  assert.equal((await call('POST', `${base}/${offerId}/accept`, ana, {})).status, 403);
  const accepted = await call('POST', `${base}/${offerId}/accept`, boris, {});
  assert.equal(accepted.status, 200, JSON.stringify(accepted.json));

  const [state] = await all('SELECT player_id FROM simulation_states WHERE id = ?;', [id.A]);
  assert.equal(state.player_id, ana);
  assert.equal((await listAiControlledStateIds(simulationId)).has(id.B), false);
  const status = await getMultiplayerStatus(simulationId);
  assert.equal(status.players.find((player) => player.id === boris).ready, true);
  assert.equal(status.allReady, false);
  const ready = await call('POST', `/${simulationId}/multiplayer/ready`, ana, {});
  assert.equal(ready.json.data.executed, true);
});

test('igrac pripajane preuzima AI domacina i gasi Full AI (REQ-SW-695)', async () => {
  const { simulationId, id, game } = await createWorld({
    mode: 'multiplayer',
    players: [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }]
  });
  // A = AI domacin, B = igrac (pripajana) — kao Srbija AI nudi RS igracu.
  const playerId = game.players[1].id;
  await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [id.A]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, id.B]);
  await run(
    `INSERT INTO simulation_mandates (simulation_id, state_id, post, army_id, option_key, enabled, params_json, updated_turn)
     VALUES (?, ?, 'premier', NULL, 'premier.war', 1, '{}', 0)
     ON CONFLICT(state_id, post, option_key) DO UPDATE SET enabled = 1;`,
    [simulationId, id.A]
  );
  await createUnificationOffer(simulationId, { fromStateId: id.A, toStateId: id.B });
  const accepted = await call('POST', `/${simulationId}/diplomacy/unifications/${await pendingId(simulationId)}/accept`, playerId, {});
  assert.equal(accepted.status, 200, JSON.stringify(accepted.json));

  const [host] = await all('SELECT player_id, absorbed_into_state_id FROM simulation_states WHERE id = ?;', [id.A]);
  const [absorbed] = await all('SELECT player_id, absorbed_into_state_id FROM simulation_states WHERE id = ?;', [id.B]);
  assert.equal(host.player_id, playerId);
  assert.equal(host.absorbed_into_state_id, null);
  assert.equal(absorbed.player_id, null);
  assert.equal(absorbed.absorbed_into_state_id, id.A);
  assert.equal((await listAiControlledStateIds(simulationId)).has(id.A), false);
  const [mandate] = await all(
    'SELECT enabled FROM simulation_mandates WHERE state_id = ? AND option_key = ?;',
    [id.A, 'premier.war']
  );
  assert.equal(Number(mandate.enabled), 0);
});

test('GM: pripojena drzava ne prima radnje ni ponude', async () => {
  const { simulationId, id } = await createWorld();
  await createUnificationOffer(simulationId, { fromStateId: id.A, toStateId: id.B });
  const accepted = await call('POST', `/${simulationId}/diplomacy/unifications/${await pendingId(simulationId)}/accept`, null, {});
  assert.equal(accepted.status, 200, JSON.stringify(accepted.json));
  for (const [method, url, body] of [
    ['GET', `/states/${id.B}/economy`],
    ['POST', '/armies', { stateId: id.B, name: 'Duh' }],
    ['POST', '/wars', { name: 'Rat', sideAParticipantIds: [id.C], sideBParticipantIds: [id.B] }],
    ['POST', '/state-budget-transfers', { fromStateId: id.A, toStateId: id.B, mode: 'grant', amount: 10 }]
  ]) {
    const result = await call(method, `/${simulationId}${url}`, null, body);
    assert.equal(result.status, 409, url);
    assert.equal(result.json.code, 'state_unified');
  }
});

test('AI odgovara na kraju poteza: jaci ili veci domacin prolazi, manji ne', async () => {
  const players = [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }];
  const strong = await createWorld({ mode: 'multiplayer', players });
  await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [strong.id.B]);
  await createUnificationOffer(strong.simulationId, { fromStateId: strong.id.A, toStateId: strong.id.B });
  await applyUnificationTurn(strong.simulationId);
  assert.equal((await all('SELECT absorbed_into_state_id AS host FROM simulation_states WHERE id = ?;', [strong.id.B]))[0].host, strong.id.A);

  const weak = await createWorld({ mode: 'multiplayer', players });
  await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [weak.id.A]);
  await createUnificationOffer(weak.simulationId, { fromStateId: weak.id.B, toStateId: weak.id.A });
  await applyUnificationTurn(weak.simulationId);
  const [offer] = await all('SELECT status, result_note FROM simulation_unifications WHERE simulation_id = ?;', [weak.simulationId]);
  assert.equal(offer.status, 'rejected');
  assert.match(offer.result_note, /slabiji/);
});

test('bez odgovora igraca ponuda istice', async () => {
  const { simulationId, id } = await createWorld();
  await setRelationValue(simulationId, id.A, id.B, 90, 0);
  await createUnificationOffer(simulationId, { fromStateId: id.A, toStateId: id.B });
  await applyUnificationTurn(simulationId);
  assert.ok(await pendingId(simulationId));
  await run('UPDATE simulations SET turn_number = 2 WHERE id = ?;', [simulationId]);
  await applyUnificationTurn(simulationId);
  assert.equal(await pendingId(simulationId), undefined);
});
