import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName } from './economyTestHarness.js';

const { getSimulationStatisticsRecord } = await import('../src/services/simulationStatisticsService.js');
const { executeSimulationNextTurn } = await import('../src/repositories/simulationTurnRepository.js');
const { buildArmySnapshots, buildStateSnapshots } = await import('../src/models/simulationStatisticsModel.js');

test('snimak: poeni vojski po kategorijama i zbir clanica u konfederaciji', () => {
  const armies = buildArmySnapshots(
    [{ id: 1, state_id: 10 }, { id: 2, state_id: 11 }],
    [
      { army_id: 1, category: 'tanks', quantity: 4, points: 40 },
      { army_id: 1, category: 'aircraft', quantity: 1, points: 25 },
      { army_id: 2, category: 'tanks', quantity: 2, points: 20 }
    ]
  );
  assert.equal(armies[0].points, 65);
  assert.deepEqual(armies[0].categories.tanks, { quantity: 4, points: 40 });

  const states = buildStateSnapshots(
    [
      { id: 10, is_confederation: 0, territories: 1000, starting_budget: 50 },
      { id: 11, is_confederation: 0, territories: 500, starting_budget: 20 },
      { id: 12, is_confederation: 1, territories: 0, starting_budget: 7 }
    ],
    [{ state_id: 10, population: 3000 }, { state_id: 11, population: 1500 }],
    armies,
    [{ confederation_state_id: 12, member_state_id: 10 }, { confederation_state_id: 12, member_state_id: 11 }]
  );
  const confederation = states.find((state) => state.stateId === 12);
  assert.equal(confederation.territory, 1500);
  assert.equal(confederation.population, 4500);
  assert.equal(confederation.budget, 7);
  assert.equal(confederation.armyPoints, 85);
  assert.deepEqual(confederation.categories.tanks, { quantity: 6, points: 60 });
  assert.equal(states.find((state) => state.stateId === 10).armyPoints, 65);
});

test('statistika: samo zavrseni potezi, bez trenutnog poteza', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');

  let record = await getSimulationStatisticsRecord(simulationId);
  assert.deepEqual(record.turns, []);
  assert.equal(record.categories.length, 6);
  const [snapshotCount] = await all('SELECT COUNT(*) AS count FROM simulation_state_turn_stats WHERE simulation_id = ?;', [simulationId]);
  assert.equal(Number(snapshotCount.count), 0);

  await executeSimulationNextTurn(simulationId);
  const [budgetAfterFirst] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [severId]);
  await executeSimulationNextTurn(simulationId);
  record = await getSimulationStatisticsRecord(simulationId);
  assert.deepEqual(record.turns.map((turn) => turn.turnNumber), [0, 1]);
  let sever = record.states.find((state) => state.id === severId);
  assert.equal(sever.series.length, 2);
  assert.equal(sever.series[0].territory, 40000);
  assert.equal(sever.series[0].population, 120000);
  assert.equal(sever.series[0].budget, 500000);
  assert.equal(sever.series[1].budget, Number(budgetAfterFirst.starting_budget));
  assert.ok(sever.series[1].budget > sever.series[0].budget);
  assert.ok(Math.abs(sever.series[0].income - (Number(budgetAfterFirst.starting_budget) - 500000)) < 1e-6);
  assert.ok(sever.series[1].income > 2 * 40000);

  await run('UPDATE simulation_states SET starting_budget = 1 WHERE id = ?;', [severId]);
  record = await getSimulationStatisticsRecord(simulationId);
  sever = record.states.find((state) => state.id === severId);
  assert.notEqual(sever.series.at(-1).budget, 1);
  assert.equal(sever.series.length, 2);
});
