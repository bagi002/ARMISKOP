import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { resolvePointsForLevel } = await import('../../../shared/science/index.js');
const { resolveEngineerLevelThreshold } = await import('../../../shared/education/index.js');
const { loadTechnology, saveTechnology } = await import('../../src/repositories/science/technologyRepository.js');
const { syncTechnologyOwnership } = await import('../../src/repositories/science/technologyOwnershipRepository.js');
const { insertConfederationMember } = await import('../../src/repositories/cabinet/cabinetLookupRepository.js');
const { replaceConfederationMembers } = await import('../../src/repositories/simulationStateSharedRepository.js');
const { declareIndependence } = await import('../../src/services/confederation/independenceService.js');
const { mergeConfederationIntoMember } = await import('../../src/services/confederation/confederationCollapseService.js');
const { findSimulationEngineer, insertEngineer, updateEngineerState } = await import('../../src/repositories/simulationEngineerRepository.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCities } = await import('../../src/repositories/simulationCitySeedRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { ensureTechnologyOwnershipSchema } = await import('../../src/config/schemas/technologyOwnershipSchema.js');

// Svijet: A, B i C su samostalne, K je konfederacija sa članicom M. A i B ulaze u K.
// insertEngineer ne upisuje posao, pa ide odmah za njim.
async function place(simulationId, values) {
  const engineerId = await insertEngineer(simulationId, values);
  await updateEngineerState({ ...values, id: engineerId });
  return engineerId;
}

async function setup({ join = ['A'] } = {}) {
  const world = await createWorld();
  const { simulationId, id } = world;
  await syncTechnologyOwnership(simulationId);
  for (const name of join) await insertConfederationMember(simulationId, id.K, id[name], 10);
  return world;
}

async function populationOf(...stateIds) {
  const rows = await all(`SELECT COALESCE(SUM(population), 0) AS n FROM simulation_cities WHERE state_id IN (${stateIds.map(() => '?').join(',')});`, stateIds);
  return Number(rows[0].n);
}
const levelOf = async (simulationId, ownerId, branch = 'industry') => (await loadTechnology(simulationId)).get(ownerId)?.[branch]?.level ?? 0;
const give = async (simulationId, ownerId, level, ...stateIds) => saveTechnology(simulationId, ownerId, 'industry', {
  points: resolvePointsForLevel(level, await populationOf(...stateIds)) * 1.001, level
});
const cityOf = async (stateId) => (await all('SELECT id, map_cell, state_id FROM simulation_cities WHERE state_id = ? ORDER BY id;', [stateId]))[0];

function engineer(homeStateId, workStateId, workplaceType, workplaceId) {
  return {
    firstName: 'Ana', lastName: 'Test', skill: 'productivity', perkKey: null, perkXp: 0, level: 6, xp: resolveEngineerLevelThreshold(6),
    profession: 'industry', preference: 'science', nationalityId: null, homeStateId, workStateId, workplaceType, workplaceId,
    universityId: null, universityName: 'U', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: null, factoryId: null,
    joinedFactoryTurn: 0, migrations: 0, career: []
  };
}

test('ulazak: tehnologija člana ulazi u zajedničku po stanovništvu i nikad je ne snizi', async () => {
  const { simulationId, id } = await setup({ join: [] });
  await give(simulationId, id.K, 2, id.M);
  await give(simulationId, id.A, 7, id.A);
  await insertConfederationMember(simulationId, id.K, id.A, 10);
  const level = await levelOf(simulationId, id.K);
  assert.ok(level > 2 && level <= 7, `nivo ${level}`);
  await give(simulationId, id.K, 7, id.M, id.A);
  await insertConfederationMember(simulationId, id.K, id.B, 10);
  assert.equal(await levelOf(simulationId, id.K), 7, 'slabiji član ne snižava');
});

test('proglašenje nezavisnosti: isti nivo objema, poeni iznova, inženjeri centra i kompanije kući', async () => {
  const { simulationId, id } = await setup({ join: ['A', 'B'] });
  await give(simulationId, id.K, 5, id.M, id.A, id.B);
  const before = (await loadTechnology(simulationId)).get(id.K).industry.points;
  const inCenter = await place(simulationId, engineer(id.A, id.M, 'science', 11));
  const inCompany = await place(simulationId, engineer(id.M, id.A, 'development', 12));
  const staying = await place(simulationId, engineer(id.M, id.B, 'development', 13));
  await declareIndependence(simulationId, id.A, { skipPendingDecision: true });
  assert.deepEqual([await levelOf(simulationId, id.A), await levelOf(simulationId, id.K)], [5, 5]);
  const technology = await loadTechnology(simulationId);
  assert.ok(technology.get(id.A).industry.points < before);
  assert.ok(technology.get(id.K).industry.points < before);
  for (const [entry, home] of [[inCenter, id.A], [inCompany, id.M]]) {
    const moved = await findSimulationEngineer(simulationId, entry);
    assert.deepEqual([moved.workStateId, moved.workplaceType, moved.workplaceId], [home, null, null]);
  }
  const kept = await findSimulationEngineer(simulationId, staying);
  assert.equal(kept.workplaceId, 13);
});

test('izlazak pa odmah povratak vraća tačno iste poene', async () => {
  const { simulationId, id } = await setup({ join: ['A', 'B'] });
  await give(simulationId, id.K, 5, id.M, id.A, id.B);
  const before = (await loadTechnology(simulationId)).get(id.K).industry.points;
  await declareIndependence(simulationId, id.A, { skipPendingDecision: true });
  await insertConfederationMember(simulationId, id.K, id.A, 10);
  const after = (await loadTechnology(simulationId)).get(id.K).industry.points;
  assert.ok(Math.abs(after - before) < 1e-6 * before, `${after} != ${before}`);
  assert.equal((await all('SELECT 1 AS n FROM simulation_technology_departures WHERE simulation_id = ?;', [simulationId])).length, 0);
});

test('mirno raspuštanje: svaka bivša članica nosi isti nivo', async () => {
  const { simulationId, id } = await setup({ join: ['A'] });
  await give(simulationId, id.K, 6, id.M, id.A);
  const worker = await place(simulationId, engineer(id.A, id.M, 'science', 11));
  await mergeConfederationIntoMember(simulationId, id.K, id.M, { negotiated: true });
  assert.deepEqual([await levelOf(simulationId, id.A), await levelOf(simulationId, id.M)], [6, 6]);
  const moved = await findSimulationEngineer(simulationId, worker);
  assert.deepEqual([moved.workStateId, moved.workplaceType], [id.A, null]);
});

test('izmjena sastava u uređivaču prenosi nivo i izostavljenom članu', async () => {
  const { simulationId, id } = await setup({ join: ['A'] });
  await give(simulationId, id.K, 4, id.M, id.A);
  await replaceConfederationMembers(simulationId, id.K, [{ stateId: id.M, contributionPercent: 10 }]);
  assert.equal(await levelOf(simulationId, id.A), 4);
});

// Cijela teritorija grada prelazi drugoj državi: samo držanje (okupacija) ili i zvanično (obnova).
async function moveCity(simulationId, city, stateId, { official }) {
  const map = await findSimulationMap(simulationId);
  const local = map.landCells.findIndex((cell) => Number(cell) === Number(city.map_cell));
  map.holders[local] = stateId;
  if (official) map.officials[local] = stateId;
  await saveMapOwnership(map);
  await syncSimulationCities(simulationId);
}

test('obnovljena država kreće sa nivoom države od koje se odvojila, a okupacija ne prenosi ništa', async () => {
  const { simulationId, id } = await setup({ join: [] });
  await give(simulationId, id.A, 5, id.A);
  await give(simulationId, id.B, 2, id.B);
  const city = await cityOf(id.A);
  // Država bez zemlje: C ostaje bez gradova, pa dobija jedan od A.
  await run('DELETE FROM simulation_cities WHERE state_id = ?;', [id.C]);
  await run('DELETE FROM simulation_technology_cities WHERE simulation_id = ? AND (holder_state_id = ? OR official_state_id = ?);',
    [simulationId, id.C, id.C]);
  await syncSimulationCities(simulationId);
  await moveCity(simulationId, city, id.C, { official: true });
  assert.equal(await levelOf(simulationId, id.C), 5);

  // Okupacija svih gradova države B pa povratak: njeno znanje ostaje njeno.
  const cities = await all('SELECT id, map_cell FROM simulation_cities WHERE state_id = ?;', [id.B]);
  for (const entry of cities) await moveCity(simulationId, entry, id.A, { official: false });
  assert.equal(await levelOf(simulationId, id.A), 5, 'osvajač ne uči osvajanjem');
  for (const entry of cities) await moveCity(simulationId, entry, id.B, { official: false });
  assert.equal(await levelOf(simulationId, id.B), 2);
});

test('centar i kompanija ostaju u gradu; ko drži grad, njegovi su', async () => {
  const { simulationId, id } = await setup({ join: [] });
  const city = await cityOf(id.A);
  await run('INSERT INTO simulation_development_companies (simulation_id, city_id, type_key, name) VALUES (?, ?, ?, ?);',
    [simulationId, city.id, 'construction', 'Biro']);
  await moveCity(simulationId, city, id.B, { official: false });
  const [row] = await all(
    'SELECT c.state_id FROM simulation_development_companies d INNER JOIN simulation_cities c ON c.id = d.city_id WHERE d.simulation_id = ?;',
    [simulationId]
  );
  assert.equal(Number(row.state_id), id.B);
});

test('stara partija bez zapisa i sa raspadnutom konfederacijom otvara se i igra potez', async () => {
  const { simulationId, id } = await setup({ join: ['A'] });
  await mergeConfederationIntoMember(simulationId, id.K, id.M, { negotiated: true });
  await run('DROP TABLE simulation_technology_members;');
  await run('DROP TABLE simulation_technology_cities;');
  await run('DROP TABLE simulation_technology_departures;');
  await ensureTechnologyOwnershipSchema(run);
  await ensureTechnologyOwnershipSchema(run);
  await executeSimulationNextTurn(simulationId);
  await executeSimulationNextTurn(simulationId);
  assert.equal((await loadTechnology(simulationId)).size, 0);
});

const { getIndependencePreview } = await import('../../src/services/confederation/independencePreviewService.js');

test('pregled izlaska kaže šta članica nosi i gubi i ništa ne mijenja', async () => {
  const { simulationId, id } = await setup({ join: ['A'] });
  await give(simulationId, id.K, 5, id.M, id.A);
  const own = await cityOf(id.A);
  const other = await cityOf(id.M);
  for (const [city, name] of [[own, 'Naš biro'], [other, 'Njihov biro']]) {
    await run('INSERT INTO simulation_development_companies (simulation_id, city_id, type_key, name) VALUES (?, ?, ?, ?);',
      [simulationId, city.id, 'construction', name]);
  }
  await place(simulationId, engineer(id.A, id.M, 'development', 12));
  await place(simulationId, engineer(id.M, id.A, 'development', 13));
  const before = JSON.stringify([...(await loadTechnology(simulationId))]);
  const preview = await getIndependencePreview(simulationId, id.A);
  assert.equal(preview.branches.find((branch) => branch.key === 'industry').level, 5);
  assert.deepEqual(preview.companies.keep.map((entry) => entry.name), ['Naš biro']);
  assert.deepEqual(preview.companies.lose.map((entry) => entry.name), ['Njihov biro']);
  assert.deepEqual(preview.engineers, { returning: 1, leaving: 1 });
  assert.equal(JSON.stringify([...(await loadTechnology(simulationId))]), before);
});

// Odluka vlasnika na #1183: bez roka za brz izlazak, ali ponavljanje ne smije dizati nivo iznad zajedničkog.
test('ponavljanje ulaska i izlaska ne diže nivo iznad zajedničkog', async () => {
  const { simulationId, id } = await setup({ join: ['A'] });
  await give(simulationId, id.K, 5, id.M, id.A);
  await give(simulationId, id.B, 1, id.B);
  const start = (await loadTechnology(simulationId)).get(id.K).industry.points;
  for (let round = 0; round < 5; round += 1) {
    await declareIndependence(simulationId, id.A, { skipPendingDecision: true });
    await run('DELETE FROM simulation_independence_crises WHERE simulation_id = ?;', [simulationId]);
    await insertConfederationMember(simulationId, id.K, id.A, 10);
  }
  const end = (await loadTechnology(simulationId)).get(id.K).industry.points;
  assert.ok(Math.abs(end - start) < 1e-6 * start, `${end} != ${start}`);
  // Nova država koja uđe i odmah izađe odnosi zajednički nivo, a zajednički ne raste.
  for (let round = 0; round < 3; round += 1) {
    await insertConfederationMember(simulationId, id.K, id.B, 10);
    await replaceConfederationMembers(simulationId, id.K, [
      { stateId: id.M, contributionPercent: 10 }, { stateId: id.A, contributionPercent: 10 }
    ]);
  }
  assert.equal(await levelOf(simulationId, id.K), 5);
  assert.equal(await levelOf(simulationId, id.B), 5);
});
