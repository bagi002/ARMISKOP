import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Lista partija i panel "Moja drzava" (REQ-SW-584).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-summary-test-')), 'summary.sqlite');

const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { updateSimulationTimeline } = await import('../../src/repositories/simulationTurnRepository.js');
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

const WESTEROS_GMMP = { s0: 0, s1: 1, s2: 0, s3: 1, s4: 0, s5: 1 };

async function createWesteros(mode, extra = {}) {
  const created = await call('POST', '', { body: { mapTemplateId: 'westeros', mode, ...extra } });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const simulation = created.json.data;
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  return { id: Number(simulation.id), ids, players: simulation.players ?? [], states: simulation.states };
}

async function insertDecision(simulationId, stateId) {
  await run(
    `INSERT INTO simulation_pending_decisions (simulation_id, state_id, post, option_key, kind, summary, created_turn, expires_turn)
     VALUES (?, ?, 'premier', 'test', 'test_kind', 'Test odluka', 0, 99);`,
    [simulationId, stateId]
  );
}

async function insertWar(simulationId, stateId, name) {
  const war = await run(
    `INSERT INTO simulation_wars (simulation_id, name, side_a_name, side_b_name, start_turn_number, start_year, start_month)
     VALUES (?, ?, 'A', 'B', 0, 1970, 1);`,
    [simulationId, name]
  );
  await run(
    `INSERT INTO simulation_war_participants (simulation_id, war_id, state_id, state_name_snapshot, participant_type, side, joined_turn_number, joined_year, joined_month)
     VALUES (?, ?, ?, 'x', 'state', 'A', 0, 1970, 1);`,
    [simulationId, war.lastID, stateId]
  );
}

test('lista partija nosi ime mape, igrace i sortira se po posljednjem potezu', async () => {
  const older = await createWesteros('gm', { stateControl: { s0: 'manual', s1: 'manual' } });
  const newer = await createWesteros('single_player', { players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  // Starija partija dobija potez, pa ide na vrh liste.
  await run("UPDATE simulations SET created_at = '2020-01-01 00:00:00' WHERE id = ?;", [older.id]);
  await run("UPDATE simulations SET created_at = '2021-01-01 00:00:00' WHERE id = ?;", [newer.id]);
  await updateSimulationTimeline(older.id, 298, 4, 1, 0);

  const list = await call('GET', '');
  assert.equal(list.status, 200);
  const ids = list.json.data.map((entry) => Number(entry.id));
  assert.ok(ids.indexOf(older.id) < ids.indexOf(newer.id), 'partija sa skorijim potezom je prva');
  const sp = list.json.data.find((entry) => Number(entry.id) === newer.id);
  assert.equal(sp.mapName, 'Westeros');
  assert.equal(sp.mode, 'single_player');
  assert.deepEqual(sp.players.map((player) => [player.name, player.stateCount]), [['Ana', 1]]);
  assert.ok(sp.lastPlayedAt);
  const gm = list.json.data.find((entry) => Number(entry.id) === older.id);
  assert.deepEqual(gm.players, []);
  assert.equal((await call('GET', `/${newer.id}`)).json.data.mapName, 'Westeros');
});

test('Moja drzava broji samo stavke igraca: ponude, predloge, odluke i ratove', async () => {
  const game = await createWesteros('gm_multiplayer', { players: [{ name: 'Ana' }, { name: 'Boris' }], stateControl: WESTEROS_GMMP });
  const [ana, boris] = game.players;
  const owned = (player) => game.states.filter((state) => Number(state.playerId) === player.id).map((state) => Number(state.id));
  const [anaState] = owned(ana);
  const [borisState] = owned(boris);

  await call('POST', `/${game.id}/diplomacy/offers`, {
    playerId: boris.id, body: { fromStateId: borisState, toStateId: anaState, kind: 'non_aggression', terms: { durationTurns: 10 } }
  });
  await insertDecision(game.id, anaState);
  await insertDecision(game.id, borisState);
  await insertWar(game.id, anaState, 'Rat za rijeku');

  const summary = await call('GET', `/${game.id}/multiplayer/command-summary`, { playerId: ana.id });
  assert.equal(summary.status, 200, JSON.stringify(summary.json));
  assert.deepEqual(summary.json.data.stateIds, owned(ana));
  assert.deepEqual(summary.json.data.counts, { incomingOffers: 1, proposalsAwaiting: 0, pendingDecisions: 1, peaceOffers: 0, procurementNegotiations: 0 });
  assert.deepEqual(summary.json.data.wars.map((war) => war.name), ['Rat za rijeku']);

  const borisSummary = await call('GET', `/${game.id}/multiplayer/command-summary`, { playerId: boris.id });
  assert.deepEqual(borisSummary.json.data.counts, { incomingOffers: 0, proposalsAwaiting: 0, pendingDecisions: 1, peaceOffers: 0, procurementNegotiations: 0 });
  assert.deepEqual(borisSummary.json.data.wars, []);

  const anonymous = await call('GET', `/${game.id}/multiplayer/command-summary`);
  assert.equal(anonymous.status, 403);
  const [{ total }] = await all('SELECT COUNT(*) AS total FROM simulation_treaty_offers WHERE simulation_id = ?;', [game.id]);
  assert.equal(Number(total), 1);
});

test('command-summary u GM partiji vraca prazan sazetak umjesto 400', async () => {
  const gm = await createWesteros('gm', { stateControl: { s0: 'manual', s1: 'manual' } });
  const summary = await call('GET', `/${gm.id}/multiplayer/command-summary`);
  assert.equal(summary.status, 200, JSON.stringify(summary.json));
  assert.deepEqual(summary.json.data.stateIds, []);
  assert.deepEqual(summary.json.data.counts, {
    incomingOffers: 0, proposalsAwaiting: 0, pendingDecisions: 0, peaceOffers: 0, procurementNegotiations: 0
  });
});
