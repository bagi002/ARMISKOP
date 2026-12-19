import assert from 'node:assert/strict';
import test from 'node:test';
import { hidesExileGovernments, isHiddenExileState, resolveHiddenExileIds } from '../../shared/game/index.js';
import { listPlayerVisibleStates } from '../../frontend/src/utils/exileVisibilityUi.js';
import { createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const { findSimulationMap, saveMapOwnership } = await import('../src/repositories/simulationMapRepository.js');
const { syncSimulationCitiesInTransaction } = await import('../src/repositories/simulationCitySeedRepository.js');
const { executeSimulationNextTurn } = await import('../src/repositories/simulationTurnRepository.js');
const { getSimulationStatisticsRecord } = await import('../src/services/simulationStatisticsService.js');
const { findSimulationById } = await import('../src/repositories/simulationReadRepository.js');

test('pravilo: vlada u egzilu je skrivena samo u Samostalnoj i Mrežnoj igri, osim svoje države', () => {
  assert.equal(hidesExileGovernments('gm'), false);
  assert.equal(hidesExileGovernments('gm_multiplayer'), false);
  assert.equal(hidesExileGovernments('single_player'), true);
  assert.equal(hidesExileGovernments('multiplayer'), true);
  assert.deepEqual([...resolveHiddenExileIds({ mode: 'gm', exileStateIds: new Set([2, 3]) })], []);
  assert.deepEqual([...resolveHiddenExileIds({ mode: 'single_player', exileStateIds: new Set([2, 3]), ownIds: [3] })], [2]);
  assert.equal(isHiddenExileState({ id: 2, isExile: true }, { mode: 'multiplayer' }), true);
  assert.equal(isHiddenExileState({ id: 2, isExile: true }, { mode: 'multiplayer', isOwn: (id) => id === 2 }), false);
  assert.equal(isHiddenExileState({ id: 2, isExile: false }, { mode: 'multiplayer' }), false);
});

test('tabela država: igrač ne vidi tuđu vladu u egzilu, GM vidi sve', () => {
  const states = [{ id: 1, isExile: false }, { id: 2, isExile: true }, { id: 3, isExile: true }];
  const ids = (list) => list.map((state) => state.id);
  assert.deepEqual(ids(listPlayerVisibleStates(states, { mode: undefined })), [1, 2, 3]);
  assert.deepEqual(ids(listPlayerVisibleStates(states, { mode: 'gm_multiplayer', ownsState: () => false })), [1, 2, 3]);
  assert.deepEqual(ids(listPlayerVisibleStates(states, { mode: 'single_player', ownsState: (id) => id === 3 })), [1, 3]);
  assert.deepEqual(listPlayerVisibleStates(undefined, { mode: 'multiplayer' }), []);
});

async function exileSetup() {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  await executeSimulationNextTurn(simulationId);
  const map = await findSimulationMap(simulationId);
  map.holders = map.holders.map((holder) => (holder === jugId ? severId : holder));
  await saveMapOwnership(map);
  await syncSimulationCitiesInTransaction(simulationId);
  return { simulationId, severId, jugId };
}

async function makeSinglePlayer(simulationId, stateId) {
  const player = Number((await run("INSERT INTO simulation_players (simulation_id, name, seat_order) VALUES (?, 'Igrac', 0);", [simulationId])).lastID);
  await run("UPDATE simulations SET mode = 'single_player' WHERE id = ?;", [simulationId]);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [player, stateId]);
  return player;
}

test('zapis simulacije označava vladu u egzilu (isExile)', async () => {
  const { simulationId, severId, jugId } = await exileSetup();
  const states = (await findSimulationById(simulationId)).states;
  assert.equal(states.find((state) => state.id === jugId).isExile, true);
  assert.equal(states.find((state) => state.id === severId).isExile, false);
});

test('statistika: GM vidi vladu u egzilu, igrač je ne vidi osim kada je njegova', async () => {
  const { simulationId, severId, jugId } = await exileSetup();
  const stateIds = (record) => record.states.map((state) => state.id);
  const armyStateIds = (record) => record.armies.map((army) => army.stateId);
  const spendingIds = (record) => (record.militarySpending?.states ?? []).map((state) => state.id);

  assert.ok(stateIds(await getSimulationStatisticsRecord(simulationId)).includes(jugId));

  const severPlayer = await makeSinglePlayer(simulationId, severId);
  const forSever = await getSimulationStatisticsRecord(simulationId, { playerId: severPlayer });
  assert.ok(stateIds(forSever).includes(severId));
  assert.equal(stateIds(forSever).includes(jugId), false);
  assert.equal(armyStateIds(forSever).includes(jugId), false);
  assert.equal(spendingIds(forSever).includes(jugId), false);
  assert.equal(stateIds(await getSimulationStatisticsRecord(simulationId, {})).includes(jugId), false);

  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [severPlayer, jugId]);
  assert.ok(stateIds(await getSimulationStatisticsRecord(simulationId, { playerId: severPlayer })).includes(jugId));
});
