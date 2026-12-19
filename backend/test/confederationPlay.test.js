import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  chooseSingleOwnership,
  listPlayableSlots,
  validateOwnershipControl
} from '../../shared/game/confederationPlay.js';

// Izbor KF ili republike + jednokratni prelaz (REQ-SW-612).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-play-')), 'kf.sqlite');

const { all, initializeDatabase } = await import('../src/config/database.js');
const { createSimulationFromTemplate } = await import('../src/services/maps/templateCreationService.js');
const { takeOverConfederationMember, resolveTakeoverStatus } = await import('../src/services/confederation/confederationTakeoverService.js');
const { default: app } = await import('../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const api = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function create(body) {
  const response = await fetch(api, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

test('slotovi: KF + republike + ostale drzave', () => {
  const slots = listPlayableSlots({
    states: [{
      name: 'FNR', type: 'confederation',
      memberStates: [{ name: 'Srbija' }, { name: 'Hrvatska' }]
    }, { name: 'Bugarska' }]
  });
  assert.deepEqual(slots.map((slot) => [slot.key, slot.kind]), [
    ['s0', 'confederation'], ['s0m0', 'member'], ['s0m1', 'member'], ['s1', 'state']
  ]);
});

test('SP: vodjenje KF daje samo KF; republike su AI', async () => {
  const result = await create({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const byName = Object.fromEntries(result.json.data.states.map((state) => [state.name, state]));
  const ana = result.json.data.players[0].id;
  assert.equal(byName['FNR Jugoslavija'].playerId, ana);
  assert.equal(byName['NR Srbija'].playerId, null);
  assert.equal(byName['NR Hrvatska'].playerId, null);
  assert.equal(byName['NR Bugarska'].playerId, null);
  const mandates = await all(
    'SELECT COUNT(*) AS total FROM simulation_mandates WHERE state_id = ? AND enabled = 1;',
    [byName['NR Srbija'].id]
  );
  assert.ok(Number(mandates[0].total) > 0, 'AI republika ima mandate');
});

test('SP: vodjenje republike daje samo tu clanicu; KF je AI', async () => {
  const ownership = chooseSingleOwnership(
    (await import('../src/services/maps/mapCatalogService.js')).getMapTemplate('balkan-1950').template,
    's0m3'
  );
  assert.equal(ownership.s0m3, 0);
  assert.equal(ownership.s0, 'ai');
  const result = await create({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: ownership
  });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const byName = Object.fromEntries(result.json.data.states.map((state) => [state.name, state]));
  const ana = result.json.data.players[0].id;
  assert.equal(byName['NR Srbija'].playerId, ana);
  assert.equal(byName['FNR Jugoslavija'].playerId, null);
  assert.equal(byName['NR Hrvatska'].playerId, null);
});

test('jednokratni prelaz KF -> republika u SP', async () => {
  const created = await create({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const simulationId = Number(created.json.data.id);
  const playerId = created.json.data.players[0].id;
  const byName = Object.fromEntries(created.json.data.states.map((state) => [state.name, state]));
  const status = await resolveTakeoverStatus(simulationId, playerId);
  assert.equal(status.available, true);
  assert.ok(status.members.some((member) => member.name === 'NR Srbija'));

  const result = await takeOverConfederationMember(simulationId, playerId, byName['NR Srbija'].id);
  assert.equal(result.memberStateId, byName['NR Srbija'].id);
  const states = await all('SELECT name, player_id FROM simulation_states WHERE simulation_id = ? AND name IN (?, ?);', [
    simulationId, 'FNR Jugoslavija', 'NR Srbija'
  ]);
  const map = Object.fromEntries(states.map((row) => [row.name, row.player_id === null ? null : Number(row.player_id)]));
  assert.equal(map['NR Srbija'], playerId);
  assert.equal(map['FNR Jugoslavija'], null);

  await assert.rejects(
    () => takeOverConfederationMember(simulationId, playerId, byName['NR Hrvatska'].id),
    /vec iskorisceno/
  );
});

test('validacija: KF i republika istom igracu nije dozvoljeno', () => {
  const template = {
    states: [{
      name: 'FNR', type: 'confederation',
      memberStates: [{ name: 'Srbija' }, { name: 'Hrvatska' }]
    }, { name: 'Bugarska' }]
  };
  assert.match(validateOwnershipControl('multiplayer', {
    ownership: { s0: 0, s0m0: 0, s0m1: 'ai', s1: 1 },
    playerCount: 2,
    template
  }), /njenim republikama upravljaju njihove vlade/);
  const slots = listPlayableSlots(template);
  assert.equal(slots[0].hint, 'Vodiš konfederaciju; republikama upravljaju njihove vlade.');
  assert.equal(slots[1].hint, 'Vodiš republiku; konfederacijom "FNR" i ostalim članicama upravljaju njihove vlade.');
});
