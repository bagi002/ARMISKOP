import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { normalizeMapScenario, pruneMapScenario, scenarioDefinesArmies } from '../../../shared/game/mapScenario.js';

// Scenario mape: pocetne vojske, odnosi i sporazumi (REQ-SW-606).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-scenario-test-')), 'scenario.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
const { toCreationPayload } = await import('../../src/services/maps/mapTemplateFormat.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

async function call(method, url, body) {
  const response = await fetch(`${apiUrl}${url}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, json: await response.json() };
}

const NORTH = 'Kraljevstvo Sjevera';
const WEST = 'Zapadne Zemlje';
const RIVER = 'Riječne Zemlje';
const NAMES = [NORTH, WEST, RIVER, 'Reach', 'Olujne Zemlje', 'Dorne'];

const SCENARIO = {
  armies: {
    [NORTH]: [{ name: 'Sjeverna vojska', budgetSharePercent: 60 }, { name: 'Nocna straza', budgetSharePercent: 40 }],
    [WEST]: []
  },
  relations: [{ a: NORTH, b: RIVER, value: 55 }],
  treaties: [{ kind: 'alliance', a: NORTH, b: RIVER }, { kind: 'non_aggression', a: WEST, b: 'Reach', terms: { durationTurns: 10 } }]
};

function editorPayload(scenario) {
  const { states, map } = toCreationPayload(getMapTemplate('westeros').template);
  const { nationalities, stateNationalities } = getMapTemplate('westeros').template.scenario;
  return { name: 'Scenario test', description: '', suggestedStartYear: 298, states, map, scenario: { nationalities, stateNationalities, ...scenario } };
}

test('validacija: nepoznata drzava, ponovljeno ime vojske, udjeli preko 100%, los odnos i sporazum', () => {
  assert.deepEqual(normalizeMapScenario(undefined, NAMES).scenario, { armies: {}, armyNames: {}, relations: [], treaties: [] });
  assert.ok(normalizeMapScenario(SCENARIO, NAMES).scenario);
  assert.match(normalizeMapScenario({ armies: { Narnija: [] } }, NAMES).error, /Narnija/);
  assert.match(normalizeMapScenario({ armies: { [NORTH]: [{ name: 'A' }], [WEST]: [{ name: ' a ' }] } }, NAMES).error, /ponavlja/);
  assert.match(normalizeMapScenario({ armies: { [NORTH]: [{ name: 'A', budgetSharePercent: 70 }, { name: 'B', budgetSharePercent: 40 }] } }, NAMES).error, /100%/);
  assert.match(normalizeMapScenario({ relations: [{ a: NORTH, b: NORTH, value: 1 }] }, NAMES).error, /različite/);
  assert.match(normalizeMapScenario({ relations: [{ a: NORTH, b: WEST, value: 150 }] }, NAMES).error, /-100 do 100/);
  assert.match(normalizeMapScenario({ treaties: [{ kind: 'trade', a: NORTH, b: WEST }] }, NAMES).error, /traje od/);
  assert.match(normalizeMapScenario({ treaties: [{ kind: 'rat', a: NORTH, b: WEST }] }, NAMES).error, /Nepoznata/);
  assert.match(normalizeMapScenario({ armyNames: { Narnija: ['A'] } }, NAMES).error, /Narnija/);
  assert.match(normalizeMapScenario({ startingInfrastructure: 999 }, NAMES).error, /infrastruktura/);
  const withNames = normalizeMapScenario({ armyNames: { [NORTH]: ['Garda'] }, startingInfrastructure: 50 }, NAMES).scenario;
  assert.deepEqual(withNames.armyNames[NORTH], ['Garda']);
  assert.equal(withNames.startingInfrastructure, 50);
  const normalized = normalizeMapScenario(SCENARIO, NAMES).scenario;
  assert.equal(scenarioDefinesArmies(normalized, WEST), true, 'prazna lista = bez vojske');
  assert.equal(scenarioDefinesArmies(normalized, 'Dorne'), false);
});

test('izmjena drzava u editoru: stavke obrisane drzave otpadaju', () => {
  const pruned = pruneMapScenario(SCENARIO, [NORTH, RIVER, 'Reach']);
  assert.deepEqual(Object.keys(pruned.armies), [NORTH]);
  assert.equal(pruned.relations.length, 1);
  assert.equal(pruned.treaties.length, 1, 'sporazum sa obrisanom državom otpada');
});

test('mapa cuva scenario; los scenario daje 400', async () => {
  const bad = await call('POST', '/maps', editorPayload({ relations: [{ a: NORTH, b: WEST, value: 500 }] }));
  assert.equal(bad.status, 400);
  const created = await call('POST', '/maps', editorPayload(SCENARIO));
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const reopened = await call('GET', `/maps/${created.json.data.id}`);
  assert.deepEqual(reopened.json.data.template.scenario.armies[WEST], []);
  assert.equal(reopened.json.data.template.scenario.treaties[1].terms.durationTurns, 10);
});

test('nova igra primjenjuje scenario: tacne vojske i udjeli, AI bez vojske, odnosi i sporazumi', async () => {
  const map = await call('POST', '/maps', editorPayload(SCENARIO));
  const created = await call('POST', '/simulations', {
    mapTemplateId: map.json.data.id, mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const simulationId = Number(created.json.data.id);
  const ids = Object.fromEntries(created.json.data.states.map((state) => [state.name, Number(state.id)]));

  const armies = await all('SELECT a.name, a.state_id, sh.percent FROM simulation_armies a LEFT JOIN simulation_army_budget_shares sh ON sh.army_id = a.id WHERE a.simulation_id = ? ORDER BY a.id;', [simulationId]);
  const byState = (name) => armies.filter((army) => Number(army.state_id) === ids[name]);
  assert.deepEqual(byState(NORTH).map((army) => [army.name, Number(army.percent)]), [['Sjeverna vojska', 60], ['Nocna straza', 40]]);
  assert.equal(byState(WEST).length, 0, 'scenario: država bez vojske, ni AI je ne dogeneriše');
  assert.deepEqual(byState('Dorne').map((army) => army.name), ['Vojska Dorne'], 'država van scenarija dobija podrazumijevanu vojsku');
  const [mandates] = await all('SELECT COUNT(*) AS total FROM simulation_mandates WHERE state_id = ? AND enabled = 1;', [ids[WEST]]);
  assert.ok(Number(mandates.total) > 0, 'AI država bez vojske ipak dobija vladu');

  const [relation] = await all('SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
    [simulationId, Math.min(ids[NORTH], ids[RIVER]), Math.max(ids[NORTH], ids[RIVER])]);
  assert.equal(Number(relation.value), 55, 'scenario zamjenjuje početnih -10 susjeda');
  const treaties = await all("SELECT kind, end_turn FROM simulation_treaties WHERE simulation_id = ? AND status = 'active' ORDER BY id;", [simulationId]);
  assert.deepEqual(treaties.map((row) => [row.kind, row.end_turn === null ? null : Number(row.end_turn)]), [['alliance', null], ['non_aggression', 10]]);
});

test('GM rucna drzava iz scenarija dobija svoje vojske, bez scenarija ostaje bez vojske', async () => {
  const map = await call('POST', '/maps', editorPayload({ armies: { [NORTH]: [{ name: 'Garda Sjevera' }] } }));
  const created = await call('POST', '/simulations', { mapTemplateId: map.json.data.id, mode: 'gm' });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const rows = await all('SELECT a.name FROM simulation_armies a WHERE a.simulation_id = ?;', [Number(created.json.data.id)]);
  assert.deepEqual(rows.map((row) => row.name), ['Garda Sjevera']);
});
