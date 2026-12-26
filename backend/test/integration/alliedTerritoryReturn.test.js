import assert from 'node:assert/strict';
import test from 'node:test';
import { all, run } from '../helpers/economyTestHarness.js';

const { createSimulationRecord } = await import('../helpers/nationalityTestFactory.js');
const { createWarRecord } = await import('../../src/services/simulationWarService.js');
const { findSimulationMap, saveMapOwnership } = await import('../../src/repositories/simulationMapRepository.js');
const { settleBattle } = await import('../../src/repositories/simulationBattleSettlementRepository.js');

const STATES = [
  { name: 'Sever', type: 'standard', startingBudgetEur: 1000, territoryKm2: 40000 },
  { name: 'Jug', type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 },
  { name: 'Istok', type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 }
];

async function territoryOf(stateId) {
  const [row] = await all('SELECT territories FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.territories);
}

// Jug (napad) i Istok su saveznici na strani A; Sever je ranije zauzeo dve celije Istoka.
async function setupAlliedScenario() {
  const simulation = await createSimulationRecord({ name: 'Saveznici', startYear: 2030, states: STATES, map: { seed: 'saveznici', anchors: {} } });
  const simulationId = Number(simulation.id);
  const ids = Object.fromEntries(
    (await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId])).map((row) => [row.name, Number(row.id)])
  );
  const map = await findSimulationMap(simulationId);
  const severLocals = map.holders.map((holder, local) => (holder === ids.Sever ? local : -1)).filter((local) => local >= 0).slice(0, 3);
  map.officials[severLocals[0]] = ids.Istok;
  map.officials[severLocals[1]] = ids.Istok;
  await saveMapOwnership(map);
  const targetCells = severLocals.map((local) => Number(map.landCells[local]));

  await createWarRecord(simulationId, {
    name: 'Rat', sideAName: 'Jug', sideBName: 'Sever', sideAParticipantIds: [ids.Jug, ids.Istok], sideBParticipantIds: [ids.Sever]
  });
  const [war] = await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]);
  const participants = await all('SELECT id, state_id FROM simulation_war_participants WHERE war_id = ?;', [war.id]);
  const participantOf = (stateId) => participants.find((row) => Number(row.state_id) === stateId).id;
  const km2 = targetCells.length * map.cellKm2;
  const result = await run(
    `INSERT INTO simulation_battles (simulation_id, war_id, name, attacker_participant_id, defender_participant_id, attacker_side,
       attacker_state_id, defender_state_id, attacker_state_name, defender_state_name, target_territory, backline_territory,
       front_position, created_turn_number, created_year, created_month, map_target_cells, map_backline_cells)
     VALUES (?, ?, 'Oslobodjenje', ?, ?, 'A', ?, ?, 'Jug', 'Sever', ?, ?, ?, 0, 2030, 1, ?, '[]');`,
    [simulationId, war.id, participantOf(ids.Jug), participantOf(ids.Sever), ids.Jug, ids.Sever, km2, km2, km2, JSON.stringify(targetCells)]
  );
  const [battleRow] = await all('SELECT * FROM simulation_battles WHERE id = ?;', [Number(result.lastID)]);
  return { simulationId, ids, targetCells, battleRow, km2, cellKm2: map.cellKm2 };
}

test('teritorija saveznika koju napadac osvoji vraca se savezniku po zavrsetku bitke', async () => {
  const { simulationId, ids, targetCells, battleRow, km2, cellKm2 } = await setupAlliedScenario();

  await settleBattle(battleRow, {
    completionReason: 'target_territory_taken',
    simulation: { turnNumber: 1, currentYear: 2030, currentMonth: 4 }
  });

  const map = await findSimulationMap(simulationId);
  const holderOf = (cell) => map.holders[map.landCells.findIndex((candidate) => Number(candidate) === cell)];
  assert.deepEqual(targetCells.map(holderOf), [ids.Istok, ids.Istok, ids.Jug]);
  assert.equal(await territoryOf(ids.Sever), 40000 - km2);
  assert.equal(await territoryOf(ids.Istok), 9000 + 2 * cellKm2);
  assert.equal(await territoryOf(ids.Jug), 9000 + cellKm2);
  const [stored] = await all('SELECT allied_returns FROM simulation_battles WHERE id = ?;', [battleRow.id]);
  assert.deepEqual(JSON.parse(stored.allied_returns), [{ stateId: ids.Istok, km2: 2 * cellKm2 }]);

  const { calculateWarTerritoryDelta } = await import('../../src/repositories/simulationWarPeaceTerritoryLedgerRepository.js');
  const delta = await calculateWarTerritoryDelta(battleRow.war_id, 0);
  assert.equal(delta.get(ids.Jug), cellKm2);
  assert.equal(delta.get(ids.Istok), 2 * cellKm2);
  assert.equal(delta.get(ids.Sever), -km2);
});
