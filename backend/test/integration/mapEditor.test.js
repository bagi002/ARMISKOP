import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Editor mapa: moje mape u bazi, ugradjene samo za citanje (REQ-SW-585).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-map-editor-test-')), 'editor.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate } = await import('../../src/services/maps/mapCatalogService.js');
const { toCreationPayload } = await import('../../src/services/maps/mapTemplateFormat.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

async function call(method, url, body) {
  const response = await fetch(`${apiUrl}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, json: await response.json() };
}

// Tijelo kakvo salje editor: drzave sa bojama + raspored, gradovi i dekor (isto kao kreiranje partije).
function editorPayload(name = 'Moje ostrvo') {
  const { states, map } = toCreationPayload(getMapTemplate('westeros').template);
  return {
    name,
    description: 'Probna mapa',
    suggestedStartYear: 1990,
    states,
    scenario: getMapTemplate('westeros').template.scenario,
    map: { ...map, cityCells: { s0: [5] }, decor: { seed: 'dekor1', params: {} } }
  };
}

test('mapa se cuva bez partije i ponovo otvara sa istim rasporedom, gradovima i dekorom', async () => {
  const before = await all('SELECT COUNT(*) AS total FROM simulations;');
  const created = await call('POST', '/maps', editorPayload());
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const map = created.json.data;
  assert.match(map.id, /^moja-\d+$/);
  assert.equal(map.source, 'custom');
  assert.equal(map.suggestedStartYear, 1990);
  const after = await all('SELECT COUNT(*) AS total FROM simulations;');
  assert.equal(after[0].total, before[0].total, 'cuvanje mape ne pravi partiju');

  const reopened = await call('GET', `/maps/${map.id}`);
  assert.equal(reopened.status, 200);
  const original = getMapTemplate('westeros').template;
  const template = reopened.json.data.template;
  assert.equal(template.seed, original.seed);
  assert.deepEqual(template.states.map((state) => state.anchor), original.states.map((state) => state.anchor));
  assert.deepEqual(template.states.map((state) => state.cities), original.states.map((state) => state.cities));
  assert.deepEqual(template.states[0].cityCells, [5]);
  assert.equal(template.decor.seed, 'dekor1');
  assert.equal(template.states[0].color, original.states[0].color);

  const list = await call('GET', '/maps');
  assert.ok(list.json.data.some((entry) => entry.id === map.id && entry.name === 'Moje ostrvo'));
});

test('moja mapa se mijenja i brise; ugradjena ne moze (403), samo se duplira', async () => {
  const created = (await call('POST', '/maps', editorPayload('Za izmjenu'))).json.data;
  const updated = await call('PUT', `/maps/${created.id}`, { ...editorPayload('Izmijenjena'), description: 'Nova' });
  assert.equal(updated.status, 200, JSON.stringify(updated.json));
  assert.equal(updated.json.data.name, 'Izmijenjena');
  assert.equal(updated.json.data.description, 'Nova');

  const putBuiltin = await call('PUT', '/maps/westeros', editorPayload());
  assert.equal(putBuiltin.status, 403);
  assert.equal(putBuiltin.json.code, 'builtin_map_readonly');
  assert.equal((await call('DELETE', '/maps/westeros')).status, 403);
  assert.equal((await call('GET', '/maps/westeros')).status, 200);

  const copy = await call('POST', '/maps/westeros/duplicate');
  assert.equal(copy.status, 201);
  assert.equal(copy.json.data.name, 'Westeros (kopija)');
  assert.equal(copy.json.data.source, 'custom');

  assert.equal((await call('DELETE', `/maps/${created.id}`)).status, 200);
  assert.equal((await call('GET', `/maps/${created.id}`)).status, 404);
  assert.equal((await call('DELETE', `/maps/${created.id}`)).status, 404);
});

test('neispravna mapa se ne cuva, a sacuvana mapa odmah sluzi za novu igru', async () => {
  const single = editorPayload('Jedna');
  single.states = single.states.slice(0, 1);
  const rejected = await call('POST', '/maps', single);
  assert.equal(rejected.status, 400);
  assert.match(rejected.json.message, /najmanje dvije/);
  assert.equal((await call('POST', '/maps', { ...editorPayload(), name: ' ' })).status, 400);

  const map = (await call('POST', '/maps', editorPayload('Za partiju'))).json.data;
  const game = await call('POST', '/simulations', {
    mapTemplateId: map.id,
    mode: 'gm',
    stateControl: { s0: 'manual', s1: 'manual', s2: 'manual', s3: 'manual', s4: 'manual', s5: 'manual' }
  });
  assert.equal(game.status, 201, JSON.stringify(game.json));
  assert.equal(game.json.data.startYear, 1990);
  assert.equal(game.json.data.mapName, 'Za partiju');
});

test('izmjena na osnovu postojece mape pravi novu mapu, a original ostaje netaknut', async () => {
  const based = editorPayload('Westeros (izmjena)');
  based.states[0] = { ...based.states[0], startingBudgetEur: 999000, name: 'Nova Federacija' };
  const created = await call('POST', '/maps', based);
  assert.equal(created.status, 201, JSON.stringify(created.json));
  assert.equal(created.json.data.template.states[0].name, 'Nova Federacija');
  const original = (await call('GET', '/maps/westeros')).json.data.template;
  assert.equal(original.states[0].name, 'Kraljevstvo Sjevera');
  assert.equal(original.states[0].startingBudgetEur, 720000);

  // "Sacuvaj kao novu" za moju mapu: druga mapa, prva bez izmjena.
  const copy = await call('POST', '/maps', { ...based, name: 'Westeros (izmjena) (izmjena)', description: 'Druga verzija' });
  assert.notEqual(copy.json.data.id, created.json.data.id);
  assert.equal((await call('GET', `/maps/${created.json.data.id}`)).json.data.description, 'Probna mapa');
});
