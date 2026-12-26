import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Format mape i ugradjeni katalog (REQ-SW-578).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-maps-test-')), 'maps.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { listMapCatalog, getMapTemplate, findMapTemplateByName } = await import('../../src/services/maps/mapCatalogService.js');
const { toCreationPayload, validateMapTemplate, summarizeMapTemplate } = await import('../../src/services/maps/mapTemplateFormat.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();

const server = app.listen(0);
const baseUrl = `http://127.0.0.1:${server.address().port}/api/maps`;
test.after(() => server.close());

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../scripts/seedBalkan1950.js');

test('GET /api/maps vraca bar 3 ugradjene mape sa stabilnim ID-jem, imenom i opisom', async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.ok(data.length >= 3);
  assert.deepEqual(data.filter((entry) => entry.source === 'builtin' && !entry.comingSoon).map(({ id }) => id), ['balkan-1950']);
  for (const id of ['balkan-1950', 'westeros', 'srednja-evropa']) {
    const map = data.find((entry) => entry.id === id);
    assert.ok(map, id);
    assert.ok(map.name && map.description, id);
    assert.equal(map.source, 'builtin');
    assert.equal(map.outdated, false);
    assert.ok(map.totalKm2 > 0 && map.stateCount >= 2);
  }
  const detail = await fetch(`${baseUrl}/balkan-1950`);
  assert.equal(detail.status, 200);
  const balkan = (await detail.json()).data;
  // FNR Jugoslavija, Bugarska, Grcka, Albanija, Rumunija i Madjarska (7226fce).
  assert.equal(balkan.template.states.length, 6);
  assert.equal(balkan.template.states[0].memberStates.length, 6);
  assert.equal(balkan.fixedGeography, true);
  assert.equal(balkan.comingSoon, false);
  const upcoming = await fetch(`${baseUrl}/balkan-1997`);
  assert.equal(upcoming.status, 200);
  const preview = (await upcoming.json()).data;
  assert.equal(preview.comingSoon, true);
  assert.equal(preview.template.id, 'balkan-1997');
  assert.equal(balkan.template.geography.landCells.length, balkan.template.geography.holders.length);
  assert.equal((await fetch(`${baseUrl}/nepostojeca`)).status, 404);
});

test('svaka mapa prolazi validaciju i kreira simulaciju; isti sablon daje identicne holders', async () => {
  for (const summary of listMapCatalog()) {
    const { template } = getMapTemplate(summary.id);
    const first = await createSimulationRecord(toCreationPayload(template));
    const second = await createSimulationRecord(toCreationPayload(template, { name: `${template.name} 2` }));
    const states = first.states.filter((state) => !state.isUnEntity);
    const memberCount = template.states.reduce((sum, state) => sum + (state.memberStates?.length ?? 0), 0);
    assert.equal(states.length, template.states.length + memberCount, summary.id);
    const [mapA, mapB] = [await findSimulationMap(Number(first.id)), await findSimulationMap(Number(second.id))];
    assert.ok(mapA?.holders?.length > 0, summary.id);
    assert.deepEqual([...mapA.holders].map((holder) => (holder === null ? null : states.findIndex((s) => Number(s.id) === Number(holder)))),
      [...mapB.holders].map((holder) => (holder === null ? null : second.states.filter((s) => !s.isUnEntity).findIndex((s) => Number(s.id) === Number(holder)))),
      summary.id);
    assert.equal(first.startYear, template.suggestedStartYear);
  }
});

test('Balkanika pocinje 1945; stari id i imena Balkan 1960 / Balkan 1950 vode na isti scenario (Issue #327, #618)', async () => {
  const { template } = getMapTemplate('balkan-1950');
  assert.equal(template.name, 'Balkanika');
  assert.equal(template.suggestedStartYear, 1945);
  assert.equal(getMapTemplate('balkan-1960').template, template);
  assert.equal(findMapTemplateByName('Balkan 1960'), template);
  assert.equal(findMapTemplateByName('Balkan 1950'), template);
  assert.equal(findMapTemplateByName('Balkanika'), template);
  assert.equal(getMapTemplate('Balkan 1950').template, template);
  assert.equal((await fetch(`${baseUrl}/balkan-1960`)).status, 200);
});

test('neispravan sablon se odbija postojecim pravilima; stara verzija generatora je outdated', () => {
  const { template } = getMapTemplate('westeros');
  assert.throws(() => validateMapTemplate({ ...template, id: 'Los ID' }), /ID mape/);
  assert.throws(() => validateMapTemplate({ ...template, states: [template.states[0]] }), /najmanje dvije/);
  assert.throws(() => validateMapTemplate({ ...template, states: [{ ...template.states[0], territoryKm2: -5 }, template.states[1]] }), /nenegativan/);
  assert.throws(() => validateMapTemplate({ ...template, seed: '' }), /oblika mape/);
  assert.equal(summarizeMapTemplate({ ...template, generatorVersion: 'hex-v0' }, 'builtin').outdated, true);
});

test('seedBalkan1950.js cita preset i nema duple podatke mape', () => {
  const source = fs.readFileSync(SCRIPT, 'utf8');
  assert.match(source, /getMapTemplate\('balkan-1950'\)/);
  for (const duplicate of ['balkan-1950.json', 'Beograd', 'territoryKm2: 128', '#003893']) assert.ok(!source.includes(duplicate), duplicate);
});

test('katalog ucitava izmijenjen preset bez restarta (REQ-SW-578, REQ-SW-640)', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const { createTemplateLoader, PRESET_DIR: source } = await import('../../src/services/maps/mapCatalogService.js');
  const directory = fs.mkdtempSync(`${os.tmpdir()}/armiskop-maps-`);
  try {
    const template = JSON.parse(fs.readFileSync(`${source}/balkan-1997.json`, 'utf8'));
    const write = () => fs.writeFileSync(`${directory}/mapa.json`, JSON.stringify(template));
    const load = createTemplateLoader(directory);
    write();
    const first = load();
    assert.equal(load(), first, 'bez izmjene ostaje kes');
    template.name = 'Balkan 1997 izmijenjen';
    write();
    assert.equal(load().get(template.id).name, template.name);
    fs.unlinkSync(`${directory}/mapa.json`);
    assert.equal(load().size, 0);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
