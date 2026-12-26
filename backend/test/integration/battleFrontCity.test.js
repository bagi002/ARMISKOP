import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBattleProgress } from '../../../shared/map/index.js';
import { all, createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { findSimulationMap } = await import('../../src/repositories/simulationMapRepository.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');

test('napredak fronta prebacuje prve celije podrucja napada koje branilac jos drzi', () => {
  const map = { landCells: [10, 11, 12, 13], holders: [2, 2, 1, 2], cellKm2: 100 };
  const battle = { frontPosition: 200, targetCells: [11, 12, 13, 10], backlineCells: [], attackerStateId: 1, defenderStateId: 2 };
  assert.deepEqual(applyBattleProgress(map, [battle]), [2, 1, 1, 1]);
  assert.deepEqual(map.holders, [2, 2, 1, 2]);
  assert.deepEqual(applyBattleProgress(map, [{ ...battle, frontPosition: -100, backlineCells: [12] }]), [2, 2, 2, 2]);
});

async function setupFrontBattle(frontCells) {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const [capital] = await all('SELECT id, map_cell FROM simulation_cities WHERE state_id = ? AND is_capital = 1;', [severId]);
  const map = await findSimulationMap(simulationId);
  const frontPosition = frontCells * map.cellKm2;
  await createWarRecord(simulationId, { name: 'Rat', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [jugId], sideBParticipantIds: [severId] });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [war.id]);
  const participantOf = (stateId) => participants.find((row) => Number(row.state_id) === stateId).id;
  const result = await run(
    `INSERT INTO simulation_battles (simulation_id, war_id, name, attacker_participant_id, defender_participant_id, attacker_side,
       attacker_state_id, defender_state_id, attacker_state_name, defender_state_name, target_territory, backline_territory,
       front_position, created_turn_number, created_year, created_month, map_target_cells, map_backline_cells)
     VALUES (?, ?, 'Bitka za prestonicu', ?, ?, 'A', ?, ?, 'Jug', 'Sever', 100, 100, ?, 0, 2030, 1, ?, '[]');`,
    [simulationId, war.id, participantOf(jugId), participantOf(severId), jugId, severId, frontPosition, JSON.stringify([Number(capital.map_cell)])]
  );
  return { simulationId, severId, jugId, capitalId: Number(capital.id), battleId: Number(result.lastID), cellKm2: map.cellKm2 };
}

test('grad koji front aktivne bitke obuhvati odmah prelazi napadacu kao okupiran', async () => {
  const { severId, jugId, capitalId, simulationId } = await setupFrontBattle(1);

  const jug = await getSimulationStateRecord(simulationId, jugId);
  const sever = await getSimulationStateRecord(simulationId, severId);
  const city = jug.cities.find((candidate) => candidate.id === capitalId);

  assert.equal(city.isOccupied, true);
  assert.equal(sever.cities.some((candidate) => candidate.id === capitalId), false);
  assert.notEqual(sever.state.capital.id, capitalId);
});

test('glavni grad se vraca braniocu kada se front povuce', async () => {
  const { severId, capitalId, battleId, simulationId } = await setupFrontBattle(1);
  await getSimulationStateRecord(simulationId, severId);

  await run('UPDATE simulation_battles SET front_position = 0 WHERE id = ?;', [battleId]);
  const sever = await getSimulationStateRecord(simulationId, severId);
  const city = sever.cities.find((candidate) => candidate.id === capitalId);

  assert.equal(city.isOccupied, false);
  assert.equal(city.isCapital, true);
  assert.equal(sever.state.capital.id, capitalId);
});
