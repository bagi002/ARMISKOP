import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildOwnership, buildOwnershipPredicates, listOwnedStates, resolveAutoSeat, resolvePlayCapabilities
} from '../../../frontend/src/utils/multiplayerOwnershipUi.js';
import { isEndTurnKey } from '../../../frontend/src/utils/gameShellUi.js';

// Single player (REQ-SW-580, REQ-SW-612).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-sp-test-')), 'sp.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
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

const YUGOSLAV_MEMBERS = new Set(['NR Slovenija', 'NR Hrvatska', 'NR Bosna i Hercegovina', 'NR Srbija', 'NR Crna Gora', 'NR Makedonija']);

async function createBalkan() {
  const simulation = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 } });
  const ids = Object.fromEntries(simulation.states.map((state) => [state.name, Number(state.id)]));
  return { id: Number(simulation.id), ids, simulation, player: simulation.players[0] };
}

test('UI: jedino sjediste se bira samo, traka zna moju drzavu, Enter/razmak zavrsavaju potez', async () => {
  const sp = await createBalkan();
  const capabilities = resolvePlayCapabilities('single_player');
  assert.equal(capabilities.autoSeat, true);
  assert.equal(capabilities.canUseGmTools, false);
  assert.equal(resolveAutoSeat(capabilities, sp.simulation.players, null), sp.player.id);
  assert.equal(resolveAutoSeat(capabilities, sp.simulation.players, sp.player.id), null);
  assert.equal(resolveAutoSeat(resolvePlayCapabilities('multiplayer'), sp.simulation.players, null), null);
  const ownership = buildOwnership(sp.simulation);
  // REQ-SW-612: igrac vodi samo FNR; republike su AI.
  const owned = listOwnedStates(ownership, sp.player);
  assert.equal(owned.length, 1);
  assert.equal(owned[0].id, sp.ids['FNR Jugoslavija']);
  const predicates = buildOwnershipPredicates(ownership, sp.player);
  assert.equal(predicates.ownsState(sp.ids['NR Srbija']), false);
  assert.equal(predicates.isForeignArmy(999999), false, 'nepoznata (nova) vojska ide na backend');
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'DIV' }), true);
  assert.equal(isEndTurnKey({ key: ' ', targetTag: 'BODY' }), true);
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'BUTTON' }), false);
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'DIV', hasOpenDialog: true }), false);
  assert.equal(isEndTurnKey({ key: 'Enter', targetTag: 'DIV', isEditable: true }), false);
});

test('jedan "Zavrsi potez" izvrsava potez; GM radnje i tudje drzave, vojske i gradovi su zakljucani', async () => {
  const sp = await createBalkan();
  const ready = await call('POST', `/${sp.id}/multiplayer/ready`, { playerId: sp.player.id });
  assert.equal(ready.status, 200, JSON.stringify(ready.json));
  assert.equal(ready.json.data.executed, true);
  assert.equal(ready.json.data.status.turnNumber, 1);
  assert.equal((await call('POST', `/${sp.id}/next-turn`, { playerId: sp.player.id, body: {} })).status, 403);
  const ownArmy = await call('POST', `/${sp.id}/armies`, { playerId: sp.player.id, body: { stateId: sp.ids['FNR Jugoslavija'], name: 'JNA' } });
  assert.equal(ownArmy.status, 201, JSON.stringify(ownArmy.json));
  const created = ownArmy.json.data.armies.find((army) => army.name === 'JNA');
  assert.ok(created);
  assert.equal((await call('GET', `/${sp.id}/armies/${created.id}`, { playerId: sp.player.id })).status, 200);
  const [aiCity] = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ?;', [sp.id, sp.ids['NR Bugarska']]);
  assert.equal((await call('GET', `/${sp.id}/cities/${aiCity.id}`, { playerId: sp.player.id })).status, 403);
  assert.equal((await call('POST', `/${sp.id}/armies`, { playerId: sp.player.id, body: { stateId: sp.ids['NR Bugarska'], name: 'X' } })).status, 403);
  assert.equal((await call('POST', `/${sp.id}/armies`, { playerId: sp.player.id, body: { stateId: sp.ids['NR Srbija'], name: 'X' } })).status, 403);
});

test('Balkan 1950, 10 poteza: AI drzave rade same, odluke AI drzava ne cekaju igraca, ponuda AI drzavi dobija odgovor', async () => {
  const sp = await createBalkan();
  const sfrj = sp.ids['FNR Jugoslavija'];
  const offer = await call('POST', `/${sp.id}/diplomacy/offers`, {
    playerId: sp.player.id, body: { fromStateId: sfrj, toStateId: sp.ids['NR Rumunija'], kind: 'trade', terms: { durationTurns: 10 } }
  });
  assert.equal(offer.status, 200, JSON.stringify(offer.json));
  const aiIds = new Set(Object.entries(sp.ids)
    .filter(([name]) => name !== 'UN' && name !== 'FNR Jugoslavija')
    .map(([, id]) => id));
  for (const name of YUGOSLAV_MEMBERS) assert.ok(aiIds.has(sp.ids[name]), name);
  for (let turn = 1; turn <= 10; turn += 1) {
    const ready = await call('POST', `/${sp.id}/multiplayer/ready`, { playerId: sp.player.id });
    assert.equal(ready.json.data.executed, true, `potez ${turn}`);
    const open = await all("SELECT state_id FROM simulation_pending_decisions WHERE simulation_id = ? AND status = 'pending';", [sp.id]);
    assert.equal(open.filter((row) => aiIds.has(Number(row.state_id))).length, 0, `potez ${turn}: odluke AI drzava`);
    if (turn === 1) {
      const offers = await all("SELECT status FROM simulation_treaty_offers WHERE simulation_id = ? AND from_state_id = ?;", [sp.id, sfrj]);
      assert.ok(offers.every((row) => row.status !== 'pending'), 'ponuda AI drzavi je odgovorena u prvom potezu');
    }
  }
  const reports = await all("SELECT DISTINCT state_id FROM simulation_mandate_reports WHERE simulation_id = ? AND option_key = 'premier.war';", [sp.id]);
  assert.deepEqual(new Set(reports.map((row) => Number(row.state_id))), aiIds, 'svaka AI drzava ima izvjestaj premijera o ratu');
  const playerMandates = await all('SELECT COUNT(*) AS n FROM simulation_mandates WHERE state_id = ? AND enabled = 1;', [sfrj]);
  assert.equal(Number(playerMandates[0].n), 0);
});
