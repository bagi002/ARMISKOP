import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { describeNationalityStartProblem, normalizeScenarioNationalities } from '../../../shared/game/scenarioNationalities.js';
import { withPresetNationalities } from '../../scripts/maps/presetNationalities.js';

// Katalog, titularne i blokada starta (REQ-SW-641, REQ-SW-644).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-nat-scenario-')), 'n.sqlite');
const { all, initializeDatabase } = await import('../../src/config/database.js');
const { getMapTemplate, listMapCatalog, PRESET_DIR } = await import('../../src/services/maps/mapCatalogService.js');
const { insertCustomTemplate, toCatalogId } = await import('../../src/repositories/mapTemplateRepository.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { createSimulationStateRecord } = await import('../../src/services/simulationStateService.js');
const { createConfederationRepublic } = await import('../../src/repositories/confederation/confederationRepublicRepository.js');
const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();
const server = app.listen(0);
test.after(() => server.close());

const CATALOG = [{ id: 'a', name: 'Prvi' }, { id: 'b', name: 'Drugi', color: '#112233' }];

test('validacija: nepoznat kljuc, los zbir, duplikat i nepoznat grad', () => {
  const check = (extra) => normalizeScenarioNationalities({ nationalities: CATALOG, ...extra }, ['X', 'Y'], ['Grad']).error;
  assert.equal(check({ stateNationalities: { X: 'a', Y: 'b' }, cities: { Grad: { birthNationalities: { a: 70, b: 30 } } } }), undefined);
  assert.match(check({ stateNationalities: { X: 'zzz' } }), /nepoznatu nacionalnost/);
  assert.match(check({ stateNationalities: { Z: 'a' } }), /ne postoji/);
  assert.match(check({ cities: { Grad: { birthNationalities: { a: 70, b: 20 } } } }), /zbir 100/);
  assert.match(check({ cities: { Grad: { nationalities: { zzz: 100 } } } }), /nepoznatu nacionalnost/);
  assert.match(check({ cities: { Drugi: { nationalities: { a: 100 } } } }), /Drugi/);
  assert.match(check({ nationalities: [...CATALOG, { id: 'c', name: 'prvi' }] }), /ponavlja/);
});

test('start traze katalog i titularnu svake drzave; nema zamjene sa drzavom', () => {
  assert.match(describeNationalityStartProblem({}, ['X']), /nema nacionalnosti/);
  assert.match(describeNationalityStartProblem({ nationalities: CATALOG, stateNationalities: { X: 'a' } }, ['X', 'Y']), /Y/);
  assert.equal(describeNationalityStartProblem({ nationalities: CATALOG, stateNationalities: { X: 'a', Y: 'a' } }, ['X', 'Y']), '');
});

test('mapa bez nacionalnosti se vidi u katalogu, ali POST partije vraca 400', async () => {
  const { template } = getMapTemplate('westeros');
  const id = toCatalogId(await insertCustomTemplate({ ...template, scenario: undefined, name: 'Bez nacija' }));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const catalog = (await (await fetch(`${base}/maps`)).json()).data;
  assert.match(catalog.find((map) => map.id === id).startProblem, /nema nacionalnosti/);
  const before = (await all('SELECT COUNT(*) AS n FROM simulations;'))[0].n;
  const response = await fetch(`${base}/simulations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mapTemplateId: id, mode: 'gm' })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /nema nacionalnosti/);
  assert.equal((await all('SELECT COUNT(*) AS n FROM simulations;'))[0].n, before);
});

test('svaka ugradjena mapa moze startovati i jednaka je svom izvoru podataka', () => {
  const catalog = listMapCatalog();
  assert.equal(catalog.length, fs.readdirSync(PRESET_DIR).filter((name) => name.endsWith('.json')).length);
  catalog.forEach((map) => {
    assert.equal(map.startProblem, '', map.id);
    const { template } = getMapTemplate(map.id);
    assert.deepEqual(template.scenario, withPresetNationalities(template.scenario, map.id), map.id);
  });
});

test('Balkan 1950: FNRJ su Jugosloveni bez vecine, a zivi i rodjeni se razlikuju', async () => {
  const { template } = getMapTemplate('balkan-1950');
  const { stateNationalities, cities } = template.scenario;
  assert.equal(stateNationalities['FNR Jugoslavija'], 'yu');
  assert.equal(template.states.flatMap((state) => state.memberStates ?? [state]).flatMap((state) => state.cities).length, Object.keys(cities).length);
  Object.values(cities).forEach((city) => assert.ok((city.nationalities.yu ?? 0) < 50));
  assert.ok(cities.Priština.birthNationalities.alb > cities.Priština.nationalities.alb);

  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const nation = new Map(game.nationalities.map((entry) => [entry.id, entry.name]));
  assert.equal(nation.get(game.states.find((state) => state.name === 'FNR Jugoslavija').nationalityId), 'Jugosloveni');
  const living = await all(
    `SELECT e.name, p.population * 100.0 / c.population AS percent FROM simulation_city_population_nationalities p
     INNER JOIN simulation_cities c ON c.id = p.city_id INNER JOIN simulation_nationalities e ON e.id = p.nationality_id
     WHERE c.simulation_id = ? AND c.name = 'Priština';`,
    [game.id]
  );
  assert.ok(Math.abs(living.find((row) => row.name === 'Albanci').percent - cities.Priština.nationalities.alb) < 0.1);
});

test('nova drzava i republika biraju samo postojecu nacionalnost, katalog se ne siri', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const count = game.nationalities.length;
  await assert.rejects(createSimulationStateRecord(game.id, { name: 'Nova' }), /izaberi postojeću/);
  await assert.rejects(createSimulationStateRecord(game.id, { name: 'Nova', nationalityId: 999999 }), /ne postoji/);
  const created = await createSimulationStateRecord(game.id, { name: 'Nova', nationalityId: game.nationalities[2].id });
  assert.equal(created.states.find((state) => state.name === 'Nova').nationalityId, game.nationalities[2].id);

  const federation = game.states.find((state) => state.name === 'FNR Jugoslavija').id;
  const member = game.states.find((state) => state.name === 'NR Srbija').id;
  const map = await findSimulationMap(game.id);
  const cellIds = [map.landCells[map.holders.findIndex((holder) => Number(holder) === member)]];
  await assert.rejects(createConfederationRepublic(game.id, federation, { name: 'Republika', cellIds }), /izaberi postojeću/);
  const republic = await createConfederationRepublic(game.id, federation, { name: 'Republika', cellIds, nationalityId: game.nationalities[1].id });
  const [row] = await all('SELECT nationality_id FROM simulation_states WHERE id = ?;', [republic.republicId]);
  assert.equal(row.nationality_id, game.nationalities[1].id);
  assert.equal((await all('SELECT id FROM simulation_nationalities WHERE simulation_id = ?;', [game.id])).length, count);
});
