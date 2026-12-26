import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultStateControl, validateStateControl } from '../../../shared/game/stateControl.js';

// Nova igra iz mape kataloga (REQ-SW-579).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-create-test-')), 'create.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/simulations`;
test.after(() => server.close());

async function create(body) {
  const response = await fetch(baseUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, json: await response.json() };
}

async function stateSetup(simulationId) {
  const rows = await all(
    `SELECT s.name, s.player_id,
      (SELECT COUNT(*) FROM simulation_armies a WHERE a.state_id = s.id) AS armies,
      (SELECT COUNT(*) FROM simulation_mandates m WHERE m.state_id = s.id AND m.enabled = 1) AS mandates
     FROM simulation_states s WHERE s.simulation_id = ? AND COALESCE(s.is_un_entity, 0) = 0;`,
    [simulationId]
  );
  return Object.fromEntries(rows.map((row) => [row.name, { player: row.player_id, armies: Number(row.armies), mandates: Number(row.mandates) }]));
}

const players = (count) => Array.from({ length: count }, (_v, index) => ({ name: `Igrac ${index + 1}` }));
const WESTEROS_GMMP = { s0: 0, s1: 1, s2: 0, s3: 1, s4: 0, s5: 1 };

test('nova igra trazi mapu iz kataloga; rucni payload mora nositi nacionalnosti', async () => {
  assert.equal((await create({ name: 'X', mapTemplateId: 'nema-je' })).status, 400);
  assert.match((await create({ name: 'X', mapTemplateId: 'nema-je' })).json.message, /mapu iz kataloga/);
  const raw = { name: 'Stari', startYear: 2030, states: [{ name: 'A', type: 'standard', startingBudgetEur: 1000, territoryKm2: 1000 }] };
  const refused = await create(raw);
  assert.equal(refused.status, 400);
  assert.match(refused.json.message, /nema nacionalnosti/);
  const legacy = await create({ ...raw, nationalitySetup: { nationalities: [{ id: 'a', name: 'A narod' }], stateNationalities: { A: 'a' } } });
  assert.equal(legacy.status, 201, JSON.stringify(legacy.json));
});

test('GM: rucne drzave bez AI, Full AI drzava dobija vojsku i mandate; podrazumijevano ime i godina iz mape', async () => {
  const result = await create({ mapTemplateId: 'westeros', mode: 'gm', stateControl: { s0: 'manual', s1: 'ai' } });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  assert.equal(result.json.data.name, 'Westeros');
  assert.equal(result.json.data.startYear, 298);
  const setup = await stateSetup(Number(result.json.data.id));
  assert.deepEqual(setup['Kraljevstvo Sjevera'], { player: null, armies: 0, mandates: 0 });
  assert.ok(setup['Zapadne Zemlje'].armies === 1 && setup['Zapadne Zemlje'].mandates > 0);
  assert.equal(setup['Riječne Zemlje'].mandates, 0, 'bez vrijednosti je ručna');
});

test('Single player: tacno jedna igracka drzava; AI drzave imaju vojsku i mandate, igracka nijedan mandat', async () => {
  const tooMany = await create({ mapTemplateId: 'westeros', mode: 'single_player', players: players(1), stateControl: { s0: 0, s1: 0 } });
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.json.message, /tačno 1 državu/);
  const result = await create({ mapTemplateId: 'westeros', mode: 'single_player', players: players(1), stateControl: { s0: 0 } });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const setup = await stateSetup(Number(result.json.data.id));
  assert.ok(setup['Kraljevstvo Sjevera'].player !== null);
  assert.equal(setup['Kraljevstvo Sjevera'].armies, 1);
  assert.equal(setup['Kraljevstvo Sjevera'].mandates, 0);
  for (const name of ['Zapadne Zemlje', 'Riječne Zemlje', 'Reach', 'Olujne Zemlje', 'Dorne']) {
    assert.equal(setup[name].player, null);
    assert.ok(setup[name].armies === 1 && setup[name].mandates > 0, name);
  }
});

test('Multiplayer: 2-8 igraca, svaki sa drzavom; AI drzave dobijaju vojske i mandate', async () => {
  const idle = await create({ mapTemplateId: 'balkan-1950', mode: 'multiplayer', players: players(2), stateControl: { s0: 0, s1: 0 } });
  assert.match(idle.json.message, /Igrač 2 nema nijednu državu/);
  assert.equal((await create({ mapTemplateId: 'balkan-1950', mode: 'multiplayer', players: players(1), stateControl: { s0: 0 } })).status, 400);
  const result = await create({ mapTemplateId: 'balkan-1950', mode: 'multiplayer', players: players(2), stateControl: { s0: 0, s1: 1 } });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const setup = await stateSetup(Number(result.json.data.id));
  assert.equal(setup['FNR Jugoslavija'].mandates, 0);
  assert.equal(setup['NR Bugarska'].mandates, 0);
  // Scenario ugradjene mape (REQ-SW-608) pocinje bez vojski; AI drzave ipak dobijaju mandate.
  for (const name of ['NR Rumunija', 'Kraljevina Grčka', 'NR Albanija']) {
    assert.ok(setup[name].armies === 0 && setup[name].mandates > 0, name);
  }
  // Republike KF su AI kada igrac vodi samo FNR (REQ-SW-612).
  assert.ok(setup['NR Srbija'].player === null && setup['NR Srbija'].mandates > 0);
});

test('GM multiplayer: sve drzave imaju igraca, AI drzava nije dozvoljena', async () => {
  const withAi = await create({ mapTemplateId: 'westeros', mode: 'gm_multiplayer', players: players(2), stateControl: { ...WESTEROS_GMMP, s5: 'ai' } });
  assert.equal(withAi.status, 400);
  const result = await create({ mapTemplateId: 'westeros', mode: 'gm_multiplayer', players: players(2), stateControl: WESTEROS_GMMP });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const setup = await stateSetup(Number(result.json.data.id));
  assert.ok(Object.values(setup).every((entry) => entry.player !== null && entry.mandates === 0 && entry.armies === 1));
});

test('zajednicki validator i pocetna dodjela po modu', () => {
  assert.deepEqual(defaultStateControl('gm', 3, 0), ['manual', 'manual', 'manual']);
  assert.deepEqual(defaultStateControl('single_player', 3, 1), [0, 'ai', 'ai']);
  assert.deepEqual(defaultStateControl('multiplayer', 4, 2), [0, 1, 'ai', 'ai']);
  assert.deepEqual(defaultStateControl('gm_multiplayer', 3, 2), [0, 1, 0]);
  assert.equal(validateStateControl('gm', { control: ['manual', 'ai'], playerCount: 0 }), '');
  assert.match(validateStateControl('gm', { control: [0, 'ai'], playerCount: 0 }), /GM modu/);
  assert.equal(validateStateControl('single_player', { control: [0, 'ai'], playerCount: 1 }), '');
  assert.match(validateStateControl('multiplayer', { control: [0, 'ai'], playerCount: 9 }), /2-8/);
});
