import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveWarChange } from '../../../shared/map/warChangeSettlement.js';
import { all, run, stateIdByName } from '../helpers/economyTestHarness.js';

// Bihac (#428): polje trece drzave ne postaje svojina drzaoca kad neko drugi sklopi mir (REQ-SW-944).
const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { insertSimulationWar } = await import('../../src/repositories/simulationWarRepository.js');
const { finalizeMapWarChanges } = await import('../../src/repositories/simulationMapFinalizeRepository.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { syncSimulationCities } = await import('../../src/repositories/simulationCitySeedRepository.js');

const NAMES = ['Krajina', 'Hrvatska', 'Bosna'];

async function setup() {
  const simulation = await createSimulationRecord({
    name: 'Treca drzava', startYear: 1991,
    states: NAMES.map((name) => ({ name, type: 'standard', startingBudgetEur: 500000, territoryKm2: 20000 })),
    map: { seed: 'bihac', anchors: {}, cityNames: {} }
  });
  const id = Number(simulation.id);
  const ids = Object.fromEntries(await Promise.all(NAMES.map(async (name) => [name, await stateIdByName(id, name)])));
  const [city] = await all('SELECT id, map_cell FROM simulation_cities WHERE simulation_id = ? AND state_id = ? ORDER BY is_capital LIMIT 1;', [id, ids.Bosna]);
  const map = await findSimulationMap(id);
  const local = map.landCells.map(Number).indexOf(Number(city.map_cell));
  map.holders[local] = ids.Krajina;
  await saveMapOwnership(map);
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [map.cellKm2, ids.Bosna]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [map.cellKm2, ids.Krajina]);
  await syncSimulationCities(id);
  const startWar = (a, b) => insertSimulationWar(id, {
    name: 'Rat', sideAName: 'A', sideBName: 'B', sideAParticipantIds: [a], sideBParticipantIds: [b], joinDefendingConfederations: false
  });
  const endWar = async (warId) => {
    await run("UPDATE simulation_wars SET status = 'completed' WHERE id = ?;", [warId]);
    await run("UPDATE simulation_war_participants SET status = 'exited' WHERE war_id = ?;", [warId]);
  };
  const cell = async () => {
    const current = await findSimulationMap(id);
    const [row] = await all('SELECT state_id FROM simulation_cities WHERE id = ?;', [city.id]);
    return { holder: current.holders[local], official: current.officials[local], cityState: Number(row.state_id) };
  };
  const km2 = async (stateId) => Number((await all('SELECT territories FROM simulation_states WHERE id = ?;', [stateId]))[0].territories);
  return { id, ids, startWar, endWar, cell, km2, cellKm2: map.cellKm2 };
}

test('grad drzave sa kojom drzalac nikad nije ratovao: okupacija dok traje rat, pa povratak vlasniku', async () => {
  const { id, ids, startWar, endWar, cell, km2, cellKm2 } = await setup();
  const warId = await startWar(ids.Krajina, ids.Hrvatska);
  await finalizeMapWarChanges(id);
  assert.deepEqual(await cell(), { holder: ids.Krajina, official: ids.Bosna, cityState: ids.Krajina });
  const before = await km2(ids.Bosna);
  await endWar(warId);
  await finalizeMapWarChanges(id);
  assert.deepEqual(await cell(), { holder: ids.Bosna, official: ids.Bosna, cityState: ids.Bosna });
  assert.equal(await km2(ids.Bosna), before + cellKm2);
});

test('poslije rata izmedju drzaoca i vlasnika stanje na terenu i dalje postaje zvanicno (REQ-SW-130)', async () => {
  const { id, ids, startWar, endWar, cell } = await setup();
  const warId = await startWar(ids.Krajina, ids.Bosna);
  await finalizeMapWarChanges(id);
  assert.equal((await cell()).official, ids.Bosna);
  await endWar(warId);
  await finalizeMapWarChanges(id);
  assert.deepEqual(await cell(), { holder: ids.Krajina, official: ids.Krajina, cityState: ids.Krajina });
});

test('pravilo: federalni plijen i polje u bici ostaju, vlasnik bez redovne drzave se priznaje drzaocu', () => {
  const base = { stillOpposed: false, everOpposed: false, holderIsConfederation: false, officialIsRegular: true, holderIsRegular: true, holderAtWar: false, reserved: false };
  assert.equal(resolveWarChange(base), 'return');
  assert.equal(resolveWarChange({ ...base, reserved: true }), 'keep');
  assert.equal(resolveWarChange({ ...base, holderIsConfederation: true, everOpposed: true }), 'keep');
  assert.equal(resolveWarChange({ ...base, officialIsRegular: false }), 'recognize');
});
